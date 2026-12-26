// Everything on the dashboard is calculated from the database on each request.
const config = require('../config/env');
const { query } = require('../config/db');
const { validate } = require('../utils/validate');
const { withAlert } = require('../utils/budgetAlerts');

async function summary(req, res) {
  const [[totals], recent] = await Promise.all([
    query(`SELECT
      (SELECT COALESCE(SUM(amount), 0) FROM fund_allocations) AS total_allocated,
      (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE payment_status = 'paid') AS total_utilized,
      (SELECT COUNT(*) FROM departments) AS departments,
      (SELECT COUNT(*) FROM projects) AS projects,
      (SELECT COUNT(*) FROM vendors) AS vendors,
      (SELECT COUNT(*) FROM transactions) AS transactions,
      (SELECT COUNT(*) FROM transactions WHERE verification_status = 'verified') AS verified_transactions`),
    query('SELECT * FROM v_transaction_details ORDER BY transaction_date DESC, id DESC LIMIT 6'),
  ]);
  res.json({ ...totals, total_remaining: totals.total_allocated - totals.total_utilized, recent_transactions: recent });
}

// The query skips months without payments; add them back as 0 so that the
// line chart does not hide quiet months. Keeps the latest 12 months.
function fillMonths(rows) {
  if (!rows.length) return [];
  const amounts = new Map(rows.map((row) => [row.month, row.amount]));
  const result = [];
  let [year, month] = rows[0].month.split('-').map(Number);
  const last = rows.at(-1).month;
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    result.push({ month: key, amount: amounts.get(key) || 0 });
    if (key >= last) return result.slice(-12);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
}

async function charts(req, res) {
  const [departments, months] = await Promise.all([
    query(`SELECT id, name, code, allocated_amount, utilized_amount
           FROM v_department_summary ORDER BY utilized_amount DESC`),
    query(`SELECT DATE_FORMAT(transaction_date, '%Y-%m') AS month, SUM(amount) AS amount
           FROM transactions WHERE payment_status = 'paid' GROUP BY month ORDER BY month`),
  ]);
  res.json({ departments, months: fillMonths(months) });
}

// Sankey data: boxes (nodes) and the money flowing between them (links).
async function sankey(req, res) {
  const { department } = validate({ department: { type: 'id' } }, req.query);
  const rows = await query(
    `SELECT department_id, department_name, project_id, project_name, vendor_id, vendor_name, SUM(amount) AS amount
     FROM v_transaction_details
     WHERE payment_status = 'paid' ${department ? 'AND department_id = ?' : ''}
     GROUP BY department_id, department_name, project_id, project_name, vendor_id, vendor_name`,
    department ? [department] : []);

  const nodes = new Map();
  const links = new Map();
  const addNode = (id, level, name, recordId) => nodes.set(id, { id, level, name, recordId });
  const addLink = (source, target, amount) => {
    const key = `${source}>${target}`;
    links.set(key, { source, target, value: (links.get(key)?.value || 0) + amount });
  };
  for (const r of rows) {
    const [d, p, v] = [`d${r.department_id}`, `p${r.project_id}`, `v${r.vendor_id}`];
    addNode('institution', 0, config.institutionName, null);
    addNode(d, 1, r.department_name, r.department_id);
    addNode(p, 2, r.project_name, r.project_id);
    addNode(v, 3, r.vendor_name, r.vendor_id);
    addLink('institution', d, r.amount);
    addLink(d, p, r.amount);
    addLink(p, v, r.amount);
  }
  res.json({ nodes: [...nodes.values()], links: [...links.values()] });
}

async function alerts(req, res) {
  const rows = await query('SELECT * FROM v_project_summary ORDER BY utilized_amount / approved_budget DESC');
  res.json(rows.map(withAlert).filter((project) => project.alert));
}

module.exports = { summary, charts, sankey, alerts };

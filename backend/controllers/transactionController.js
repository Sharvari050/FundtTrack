const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere, searchIn, insertWithCode } = require('../utils/sql');
const { withAlert } = require('../utils/budgetAlerts');

const PAYMENT = ['pending', 'paid', 'failed'];
const VERIFICATION = ['pending', 'verified', 'rejected'];

const rules = {
  transaction_date: { type: 'date', required: true },
  project_id: { type: 'id', required: true },
  vendor_id: { type: 'id', required: true },
  amount: { type: 'money', required: true },
  description: { type: 'string', required: true, min: 3, max: 255 },
  utilization_note: { type: 'string', max: 255 },
  payment_status: { type: 'enum', values: PAYMENT, required: true },
};

function today() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function readBody(req) {
  const data = validate(rules, req.body);
  if (data.payment_status === 'paid' && data.transaction_date > today()) {
    throw new ApiError(400, 'A paid transaction cannot have a future date.', { transaction_date: 'cannot be in the future' });
  }
  return data;
}

async function list(req, res) {
  const f = validate({
    search: { type: 'string', max: 100 },
    department: { type: 'id' }, project: { type: 'id' }, vendor: { type: 'id' },
    payment_status: { type: 'enum', values: PAYMENT },
    verification_status: { type: 'enum', values: VERIFICATION },
    from: { type: 'date' }, to: { type: 'date' },
    page: { type: 'id', default: 1 },
    limit: { type: 'id', default: 15 },
  }, req.query);
  const limit = Math.min(f.limit, 100);
  const { where, params } = buildWhere([
    searchIn(['transaction_code', 'description', 'project_name', 'vendor_name', 'department_name'], f.search),
    ['department_id = ?', f.department],
    ['project_id = ?', f.project],
    ['vendor_id = ?', f.vendor],
    ['payment_status = ?', f.payment_status],
    ['verification_status = ?', f.verification_status],
    ['transaction_date >= ?', f.from],
    ['transaction_date <= ?', f.to],
  ]);
  const [[totals], items] = await Promise.all([
    query(`SELECT COUNT(*) AS total, COALESCE(SUM(amount), 0) AS total_amount FROM v_transaction_details ${where}`, params),
    // MySQL prepared statements need LIMIT values to be sent as text.
    query(`SELECT * FROM v_transaction_details ${where} ORDER BY transaction_date DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, String(limit), String((f.page - 1) * limit)]),
  ]);
  res.json({ items, ...totals, page: f.page, pages: Math.max(1, Math.ceil(totals.total / limit)) });
}

async function getOne(req, res) {
  const id = idParam(req);
  const [transaction] = await query('SELECT * FROM v_transaction_details WHERE id = ?', [id]);
  if (!transaction) throw new ApiError(404, 'Transaction not found.');
  const history = await query(
    `SELECT r.id, r.previous_status, r.new_status, r.remarks, r.created_at, u.full_name AS verified_by
     FROM verification_records r LEFT JOIN users u ON u.id = r.verified_by
     WHERE r.transaction_id = ? ORDER BY r.id DESC`, [id]);
  res.json({ ...transaction, history });
}

async function assertVendorActive(run, vendorId) {
  const [vendor] = await run('SELECT is_active FROM vendors WHERE id = ?', [vendorId]);
  if (!vendor) throw new ApiError(400, 'The selected vendor does not exist.', { vendor_id: 'does not exist' });
  if (!vendor.is_active) throw new ApiError(400, 'This vendor is inactive and cannot receive new payments.', { vendor_id: 'is inactive' });
}

// Lets the form show a budget alert straight after saving.
async function projectAlert(projectId) {
  const [project] = await query('SELECT * FROM v_project_summary WHERE id = ?', [projectId]);
  return withAlert(project).alert;
}

async function create(req, res) {
  const data = readBody(req);
  const created = await withTransaction(async (run) => {
    await assertVendorActive(run, data.vendor_id);
    const prefix = `TXN-${data.transaction_date.slice(0, 4)}`;
    return insertWithCode(run, 'transactions', 'transaction_code', prefix, { ...data, created_by: req.user.id });
  });
  res.status(201).json({ ...created, alert: await projectAlert(data.project_id) });
}

// There is no delete on purpose: financial records should stay visible.
async function update(req, res) {
  const id = idParam(req);
  const d = readBody(req);
  const verificationReset = await withTransaction(async (run) => {
    const [old] = await run('SELECT * FROM transactions WHERE id = ? FOR UPDATE', [id]);
    if (!old) throw new ApiError(404, 'Transaction not found.');
    if (old.vendor_id !== d.vendor_id) await assertVendorActive(run, d.vendor_id);

    await run(
      `UPDATE transactions SET transaction_date = ?, project_id = ?, vendor_id = ?, amount = ?,
              description = ?, utilization_note = ?, payment_status = ? WHERE id = ?`,
      [d.transaction_date, d.project_id, d.vendor_id, d.amount, d.description, d.utilization_note, d.payment_status, id]);

    // A check made on the old details says nothing about the new ones,
    // so any real change sends the record back to "pending".
    const changed = Object.keys(rules).some((key) => old[key] !== d[key]);
    if (!changed || old.verification_status === 'pending') return false;
    await run("UPDATE transactions SET verification_status = 'pending' WHERE id = ?", [id]);
    await run(
      `INSERT INTO verification_records (transaction_id, previous_status, new_status, remarks, verified_by)
       VALUES (?, ?, 'pending', 'Reset automatically because the transaction was edited.', ?)`,
      [id, old.verification_status, req.user.id]);
    return true;
  });
  res.json({ id, verification_reset: verificationReset, alert: await projectAlert(d.project_id) });
}

module.exports = { list, getOne, create, update };

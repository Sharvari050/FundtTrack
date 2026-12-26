const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere, searchIn, insertWithCode } = require('../utils/sql');
const { withAlert } = require('../utils/budgetAlerts');
const { lockDepartments, assertWithinAllocation } = require('../utils/departmentFunds');

const STATUSES = ['planned', 'active', 'on_hold', 'completed'];

const rules = {
  department_id: { type: 'id', required: true },
  name: { type: 'string', required: true, min: 2, max: 150 },
  description: { type: 'string', max: 500 },
  approved_budget: { type: 'money', required: true },
  status: { type: 'enum', values: STATUSES, required: true },
  start_date: { type: 'date', required: true },
  end_date: { type: 'date' },
};

function readBody(req) {
  const data = validate(rules, req.body);
  if (data.end_date && data.end_date < data.start_date) {
    throw new ApiError(400, 'end date must be on or after the start date', { end_date: 'must be on or after the start date' });
  }
  return data;
}

async function list(req, res) {
  const f = validate({
    search: { type: 'string', max: 100 },
    department: { type: 'id' },
    status: { type: 'enum', values: STATUSES },
  }, req.query);
  const { where, params } = buildWhere([
    searchIn(['name', 'project_code', 'department_name'], f.search),
    ['department_id = ?', f.department],
    ['status = ?', f.status],
  ]);
  const rows = await query(`SELECT * FROM v_project_summary ${where} ORDER BY name`, params);
  res.json(rows.map(withAlert));
}

async function getOne(req, res) {
  const id = idParam(req);
  const [project] = await query('SELECT * FROM v_project_summary WHERE id = ?', [id]);
  if (!project) throw new ApiError(404, 'Project not found.');
  const transactions = await query(
    'SELECT * FROM v_transaction_details WHERE project_id = ? ORDER BY transaction_date DESC, id DESC', [id]);
  res.json({ ...withAlert(project), transactions });
}

async function create(req, res) {
  const data = readBody(req);
  const created = await withTransaction(async (run) => {
    await lockDepartments(run, [data.department_id]);
    const row = await insertWithCode(run, 'projects', 'project_code', 'PRJ', data);
    await assertWithinAllocation(run, data.department_id);
    return row;
  });
  res.status(201).json(created);
}

async function update(req, res) {
  const id = idParam(req);
  const d = readBody(req);
  await withTransaction(async (run) => {
    const [current] = await run('SELECT department_id FROM projects WHERE id = ?', [id]);
    if (!current) throw new ApiError(404, 'Project not found.');
    await lockDepartments(run, [current.department_id, d.department_id]);
    await run(
      `UPDATE projects SET department_id = ?, name = ?, description = ?, approved_budget = ?,
              status = ?, start_date = ?, end_date = ? WHERE id = ?`,
      [d.department_id, d.name, d.description, d.approved_budget, d.status, d.start_date, d.end_date, id]);
    await assertWithinAllocation(run, d.department_id);
  });
  res.json({ id });
}

async function remove(req, res) {
  const result = await query('DELETE FROM projects WHERE id = ?', [idParam(req)]);
  if (!result.affectedRows) throw new ApiError(404, 'Project not found.');
  res.json({ message: 'Project deleted.' });
}

module.exports = { list, getOne, create, update, remove };

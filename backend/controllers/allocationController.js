// Fund allocations: money granted by the institution to a department.
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere } = require('../utils/sql');
const { lockDepartments, assertWithinAllocation } = require('../utils/departmentFunds');

const rules = {
  department_id: { type: 'id', required: true },
  financial_year: { type: 'string', required: true, max: 7, pattern: /^20\d{2}-\d{2}$/, message: 'must look like 2026-27' },
  source: { type: 'string', required: true, min: 2, max: 120 },
  amount: { type: 'money', required: true },
  allocated_on: { type: 'date', required: true },
  notes: { type: 'string', max: 255 },
};

function readBody(req) {
  const data = validate(rules, req.body);
  const [start, end] = data.financial_year.split('-').map(Number);
  if ((start + 1) % 100 !== end) {
    throw new ApiError(400, 'financial year must cover two consecutive years, such as 2026-27', { financial_year: 'must look like 2026-27' });
  }
  return data;
}

async function list(req, res) {
  const f = validate({ department: { type: 'id' } }, req.query);
  const { where, params } = buildWhere([['a.department_id = ?', f.department]]);
  res.json(await query(
    `SELECT a.*, d.name AS department_name FROM fund_allocations a
     JOIN departments d ON d.id = a.department_id ${where}
     ORDER BY a.allocated_on DESC, a.id DESC`, params));
}

async function create(req, res) {
  const d = readBody(req);
  const id = await withTransaction(async (run) => {
    await lockDepartments(run, [d.department_id]);
    const result = await run(
      `INSERT INTO fund_allocations (department_id, financial_year, source, amount, allocated_on, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [d.department_id, d.financial_year, d.source, d.amount, d.allocated_on, d.notes]);
    return result.insertId;
  });
  res.status(201).json({ id });
}

async function update(req, res) {
  const id = idParam(req);
  const d = readBody(req);
  await withTransaction(async (run) => {
    const [current] = await run('SELECT department_id FROM fund_allocations WHERE id = ?', [id]);
    if (!current) throw new ApiError(404, 'Allocation not found.');
    await lockDepartments(run, [current.department_id, d.department_id]);
    await run(
      `UPDATE fund_allocations SET department_id = ?, financial_year = ?, source = ?, amount = ?,
              allocated_on = ?, notes = ? WHERE id = ?`,
      [d.department_id, d.financial_year, d.source, d.amount, d.allocated_on, d.notes, id]);
    // Moving or reducing a grant must not leave the old department short.
    await assertWithinAllocation(run, current.department_id);
    await assertWithinAllocation(run, d.department_id);
  });
  res.json({ id });
}

async function remove(req, res) {
  const id = idParam(req);
  await withTransaction(async (run) => {
    const [current] = await run('SELECT department_id FROM fund_allocations WHERE id = ?', [id]);
    if (!current) throw new ApiError(404, 'Allocation not found.');
    await lockDepartments(run, [current.department_id]);
    await run('DELETE FROM fund_allocations WHERE id = ?', [id]);
    await assertWithinAllocation(run, current.department_id);
  });
  res.json({ message: 'Allocation deleted.' });
}

module.exports = { list, create, update, remove };

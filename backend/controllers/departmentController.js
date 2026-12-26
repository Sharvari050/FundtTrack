const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere, searchIn } = require('../utils/sql');
const { withAlert } = require('../utils/budgetAlerts');

const rules = {
  code: { type: 'string', required: true, min: 2, max: 10, pattern: /^[A-Za-z0-9-]+$/, message: 'may only contain letters, numbers and hyphens' },
  name: { type: 'string', required: true, min: 2, max: 120 },
  head_name: { type: 'string', required: true, min: 2, max: 100 },
  description: { type: 'string', max: 500 },
};

async function list(req, res) {
  const { search } = validate({ search: { type: 'string', max: 100 } }, req.query);
  const { where, params } = buildWhere([searchIn(['name', 'code', 'head_name'], search)]);
  res.json(await query(`SELECT * FROM v_department_summary ${where} ORDER BY name`, params));
}

async function getOne(req, res) {
  const id = idParam(req);
  const [department] = await query('SELECT * FROM v_department_summary WHERE id = ?', [id]);
  if (!department) throw new ApiError(404, 'Department not found.');
  const [projects, allocations] = await Promise.all([
    query('SELECT * FROM v_project_summary WHERE department_id = ? ORDER BY name', [id]),
    query('SELECT * FROM fund_allocations WHERE department_id = ? ORDER BY allocated_on DESC, id DESC', [id]),
  ]);
  res.json({ ...department, projects: projects.map(withAlert), allocations });
}

async function create(req, res) {
  const d = validate(rules, req.body);
  const result = await query(
    'INSERT INTO departments (code, name, head_name, description) VALUES (?, ?, ?, ?)',
    [d.code.toUpperCase(), d.name, d.head_name, d.description]);
  res.status(201).json({ id: result.insertId });
}

async function update(req, res) {
  const id = idParam(req);
  const d = validate(rules, req.body);
  const result = await query(
    'UPDATE departments SET code = ?, name = ?, head_name = ?, description = ? WHERE id = ?',
    [d.code.toUpperCase(), d.name, d.head_name, d.description, id]);
  if (!result.affectedRows) throw new ApiError(404, 'Department not found.');
  res.json({ id });
}

// Foreign keys refuse this (409) while the department has projects or funds.
async function remove(req, res) {
  const result = await query('DELETE FROM departments WHERE id = ?', [idParam(req)]);
  if (!result.affectedRows) throw new ApiError(404, 'Department not found.');
  res.json({ message: 'Department deleted.' });
}

module.exports = { list, getOne, create, update, remove };

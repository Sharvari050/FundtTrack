const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere, searchIn, insertWithCode } = require('../utils/sql');

const rules = {
  name: { type: 'string', required: true, min: 2, max: 150 },
  category: { type: 'string', required: true, min: 2, max: 80 },
  contact_person: { type: 'string', max: 100 },
  email: { type: 'email' },
  phone: { type: 'string', max: 20, pattern: /^[0-9+() -]{6,20}$/, message: 'must be a valid phone number' },
  address: { type: 'string', max: 255 },
  is_active: { type: 'boolean', default: true },
};

// Contact details of people are only sent to administrators.
function hideContacts(vendor, user) {
  const { contact_person, email, phone, ...rest } = vendor;
  const result = { ...rest, is_active: Boolean(vendor.is_active) };
  return user?.role === 'admin' ? { ...result, contact_person, email, phone } : result;
}

async function list(req, res) {
  const { search } = validate({ search: { type: 'string', max: 100 } }, req.query);
  const { where, params } = buildWhere([searchIn(['name', 'vendor_code', 'category'], search)]);
  const rows = await query(`SELECT * FROM v_vendor_summary ${where} ORDER BY name`, params);
  res.json(rows.map((vendor) => hideContacts(vendor, req.user)));
}

async function getOne(req, res) {
  const id = idParam(req);
  const [vendor] = await query('SELECT * FROM v_vendor_summary WHERE id = ?', [id]);
  if (!vendor) throw new ApiError(404, 'Vendor not found.');
  const [projects, payments] = await Promise.all([
    query(
      `SELECT project_id AS id, project_name AS name, department_name,
              SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END) AS paid_amount
       FROM v_transaction_details WHERE vendor_id = ?
       GROUP BY project_id, project_name, department_name ORDER BY paid_amount DESC`, [id]),
    query('SELECT * FROM v_transaction_details WHERE vendor_id = ? ORDER BY transaction_date DESC, id DESC', [id]),
  ]);
  res.json({ ...hideContacts(vendor, req.user), projects, payments });
}

async function create(req, res) {
  const data = validate(rules, req.body);
  const created = await withTransaction((run) => insertWithCode(run, 'vendors', 'vendor_code', 'VEN', data));
  res.status(201).json(created);
}

async function update(req, res) {
  const id = idParam(req);
  const d = validate(rules, req.body);
  const result = await query(
    `UPDATE vendors SET name = ?, category = ?, contact_person = ?, email = ?, phone = ?,
            address = ?, is_active = ? WHERE id = ?`,
    [d.name, d.category, d.contact_person, d.email, d.phone, d.address, d.is_active, id]);
  if (!result.affectedRows) throw new ApiError(404, 'Vendor not found.');
  res.json({ id });
}

async function remove(req, res) {
  const result = await query('DELETE FROM vendors WHERE id = ?', [idParam(req)]);
  if (!result.affectedRows) throw new ApiError(404, 'Vendor not found.');
  res.json({ message: 'Vendor deleted.' });
}

module.exports = { list, getOne, create, update, remove };

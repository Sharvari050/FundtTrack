const crypto = require('crypto');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');
const { buildWhere } = require('../utils/sql');

const TYPES = ['feedback', 'suggestion', 'questionable_transaction'];
const STATUSES = ['submitted', 'under_review', 'resolved', 'dismissed'];

// Random and hard to guess, because anyone holding the code can see the status.
// Letters that look alike (0/O, 1/I) are left out.
function newReference() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `FB-${Array.from(crypto.randomBytes(10), (byte) => alphabet[byte % 32]).join('')}`;
}

async function submit(req, res) {
  const d = validate({
    type: { type: 'enum', values: TYPES, required: true },
    name: { type: 'string', max: 100 },
    email: { type: 'email' },
    transaction_code: { type: 'string', max: 40 },
    subject: { type: 'string', required: true, min: 3, max: 150 },
    message: { type: 'string', required: true, min: 10, max: 2000 },
  }, req.body);

  let transactionId = null;
  if (d.type === 'questionable_transaction') {
    const [row] = await query('SELECT id FROM transactions WHERE transaction_code = ?', [d.transaction_code]);
    if (!row) {
      throw new ApiError(400, 'Enter the ID of the transaction you are reporting, such as TXN-2026-00001.',
        { transaction_code: 'was not found' });
    }
    transactionId = row.id;
  }
  const reference = newReference();
  await query(
    `INSERT INTO feedback (reference_code, user_id, name, email, type, transaction_id, subject, message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [reference, req.user?.id ?? null, d.name ?? req.user?.full_name ?? null, d.email ?? req.user?.email ?? null,
      d.type, transactionId, d.subject, d.message]);
  res.status(201).json({ reference_code: reference });
}

// Public: shows progress only, never the sender's name, email or message.
async function status(req, res) {
  const { code } = validate({ code: { type: 'string', required: true, max: 20 } }, req.params);
  const [row] = await query(
    `SELECT reference_code, type, subject, status, admin_response, created_at, updated_at
     FROM feedback WHERE reference_code = ?`, [code.toUpperCase()]);
  if (!row) throw new ApiError(404, 'No feedback was found with this reference code.');
  res.json(row);
}

async function mine(req, res) {
  res.json(await query(
    `SELECT reference_code, type, subject, status, admin_response, created_at
     FROM feedback WHERE user_id = ? ORDER BY id DESC`, [req.user.id]));
}

async function list(req, res) {
  const f = validate({ status: { type: 'enum', values: STATUSES }, type: { type: 'enum', values: TYPES } }, req.query);
  const { where, params } = buildWhere([['f.status = ?', f.status], ['f.type = ?', f.type]]);
  res.json(await query(
    `SELECT f.*, t.transaction_code FROM feedback f
     LEFT JOIN transactions t ON t.id = f.transaction_id ${where} ORDER BY f.created_at DESC, f.id DESC`, params));
}

async function update(req, res) {
  const id = idParam(req);
  const d = validate({
    status: { type: 'enum', values: STATUSES, required: true },
    admin_response: { type: 'string', max: 1000 },
  }, req.body);
  const result = await query('UPDATE feedback SET status = ?, admin_response = ? WHERE id = ?',
    [d.status, d.admin_response, id]);
  if (!result.affectedRows) throw new ApiError(404, 'Feedback not found.');
  res.json({ id });
}

module.exports = { submit, status, mine, list, update };

const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { validate, idParam } = require('../utils/validate');

// Latest status changes across all transactions.
async function history(req, res) {
  res.json(await query(
    `SELECT r.id, r.transaction_id, r.previous_status, r.new_status, r.remarks, r.created_at,
            u.full_name AS verified_by, t.transaction_code
     FROM verification_records r
     JOIN transactions t ON t.id = r.transaction_id
     LEFT JOIN users u ON u.id = r.verified_by
     ORDER BY r.id DESC LIMIT 50`));
}

async function updateStatus(req, res) {
  const id = idParam(req, 'transactionId');
  const { status, remarks } = validate({
    status: { type: 'enum', values: ['pending', 'verified', 'rejected'], required: true },
    remarks: { type: 'string', max: 500 },
  }, req.body);
  if (status === 'rejected' && !remarks) {
    throw new ApiError(400, 'Please give a reason for the rejection.', { remarks: 'is required when rejecting' });
  }
  await withTransaction(async (run) => {
    const [current] = await run('SELECT verification_status FROM transactions WHERE id = ? FOR UPDATE', [id]);
    if (!current) throw new ApiError(404, 'Transaction not found.');
    if (current.verification_status === status) throw new ApiError(409, `This transaction is already ${status}.`);
    await run('UPDATE transactions SET verification_status = ? WHERE id = ?', [status, id]);
    await run(
      `INSERT INTO verification_records (transaction_id, previous_status, new_status, remarks, verified_by)
       VALUES (?, ?, ?, ?, ?)`, [id, current.verification_status, status, remarks, req.user.id]);
  });
  res.json({ id, verification_status: status });
}

module.exports = { history, updateStatus };

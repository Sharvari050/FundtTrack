// Creates the administrator, or updates its password, from the .env values.
// Used by the command-line scripts only; no web page can reach this.
const bcrypt = require('bcryptjs');
const config = require('../config/env');

async function saveAdminAccount(connection) {
  const { email, password } = config.admin;
  if (!email) throw new Error('Set ADMIN_EMAIL in .env first.');
  if (password.length < 10 || Buffer.byteLength(password) > 72) {
    throw new Error('ADMIN_PASSWORD in .env must be 10 to 72 characters long.');
  }
  const hash = await bcrypt.hash(password, 12);
  // Claim the locked account from seed.sql if it has not been used yet.
  await connection.execute(
    "UPDATE users SET email = ? WHERE role = 'admin' AND password_hash = '!'", [email]);
  await connection.execute(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ('Portal Administrator', ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'admin', is_active = TRUE`,
    [email, hash]);
  return email;
}

module.exports = { saveAdminAccount };

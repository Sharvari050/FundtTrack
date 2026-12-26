// npm run db:setup  -> creates the database, tables and demo data if missing
// npm run db:reset  -> DELETES the database first, then does the same
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../backend/config/env');
const { saveAdminAccount } = require('../backend/utils/adminAccount');

const { database, ...server } = config.db;

// The .sql files use the name fundttrack_db; swap in DB_NAME if it differs.
function readSql(file) {
  return fs.readFileSync(path.join(__dirname, '../database', file), 'utf8')
    .replaceAll('fundttrack_db', database);
}

async function setup({ reset = false } = {}) {
  if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME may only contain letters, numbers and _');
  const connection = await mysql.createConnection({ ...server, multipleStatements: true });
  try {
    if (reset) await connection.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await connection.query(readSql('database.sql'));
    const [[{ total }]] = await connection.query(
      'SELECT (SELECT COUNT(*) FROM departments) + (SELECT COUNT(*) FROM users) AS total');
    const seeded = total === 0;
    if (seeded) await connection.query(readSql('seed.sql'));
    const email = await saveAdminAccount(connection);
    return { seeded, email };
  } finally {
    await connection.end();
  }
}

module.exports = { setup };

// Only run when started from the command line (the tests import setup instead).
if (require.main === module) {
  setup({ reset: process.argv.includes('--reset') })
    .then(({ seeded, email }) => {
      console.log(`Database "${database}" is ready.`);
      console.log(seeded ? 'Demo data was added.' : 'Existing data was kept.');
      console.log(`Administrator login: ${email} (password: ADMIN_PASSWORD in .env)`);
    })
    .catch((error) => {
      console.error('Database setup failed:', error.message);
      if (error.code === 'ER_ACCESS_DENIED_ERROR') console.error('-> Check DB_USER and DB_PASSWORD in the .env file.');
      if (error.code === 'ECONNREFUSED') console.error('-> MySQL is not running, or DB_HOST/DB_PORT is wrong.');
      process.exitCode = 1;
    });
}

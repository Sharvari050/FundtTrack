// MySQL connection pool: a set of open connections that requests share.
const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  decimalNumbers: true, // return DECIMAL columns as numbers, not strings
  dateStrings: true,    // return dates as 'YYYY-MM-DD', avoiding timezone shifts
});

// Run one query. Values go in "params" and replace each "?" safely, so user
// input can never change the SQL itself (this prevents SQL injection).
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

// Run several queries as one unit: either all are saved, or none are.
async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const run = async (sql, params = []) => (await connection.execute(sql, params))[0];
    const result = await work(run);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, query, withTransaction };

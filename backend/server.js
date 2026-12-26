// Starting point of the application: npm start
const config = require('./config/env');
const { pool, query } = require('./config/db');
const app = require('./app');

async function start() {
  if (config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET in .env must have at least 32 characters (see .env.example).');
  }
  await query('SELECT 1 FROM transactions LIMIT 1'); // stop early if the database is not ready
  const server = app.listen(config.port, (error) => {
    if (error) {
      console.error(error.code === 'EADDRINUSE'
        ? `Port ${config.port} is already in use. Change PORT in .env.` : error.message);
      process.exit(1);
    }
    console.log(`FundtTrack is running at http://localhost:${config.port}`);
  });
  process.on('SIGINT', () => server.close(() => pool.end().then(() => process.exit(0))));
}

const HINTS = {
  ER_ACCESS_DENIED_ERROR: 'Check DB_USER and DB_PASSWORD in the .env file.',
  ECONNREFUSED: 'MySQL is not running, or DB_HOST/DB_PORT in .env is wrong.',
  ER_BAD_DB_ERROR: 'The database does not exist yet. Run: npm run db:setup',
  ER_NO_SUCH_TABLE: 'The tables do not exist yet. Run: npm run db:setup',
};

start().catch((error) => {
  console.error('Could not start:', error.message);
  if (HINTS[error.code]) console.error('->', HINTS[error.code]);
  process.exit(1);
});

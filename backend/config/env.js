// Reads settings from the .env file and checks them once, at startup.
// Every other file imports settings from here instead of using process.env.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });

const env = process.env;

// MySQL 8 protects the password during login with either TLS or a public key.
// Asking the server for its key is safe on this computer, because nothing
// leaves the machine. For a MySQL server elsewhere, use an encrypted connection.
const dbHost = env.DB_HOST || '127.0.0.1';
const isLocalDb = ['localhost', '127.0.0.1', '::1'].includes(dbHost);

const config = {
  port: Number(env.PORT) || 3000,
  isProduction: env.NODE_ENV === 'production',
  db: {
    host: dbHost,
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'fundttrack_db',
    ...(isLocalDb ? { allowPublicKeyRetrieval: true } : { ssl: {} }),
  },
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresHours: Number(env.JWT_EXPIRES_HOURS) || 8,
  admin: {
    email: (env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: env.ADMIN_PASSWORD || '',
  },
  institutionName: env.INSTITUTION_NAME || 'Demo Institute of Technology',
  demoMode: env.DEMO_MODE !== 'false',
};

module.exports = config;

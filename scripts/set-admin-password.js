// npm run admin:password -> applies ADMIN_EMAIL / ADMIN_PASSWORD from .env
const { pool } = require('../backend/config/db');
const { saveAdminAccount } = require('../backend/utils/adminAccount');

saveAdminAccount(pool)
  .then((email) => console.log(`Administrator password updated for ${email}.`))
  .catch((error) => { console.error('Failed:', error.message); process.exitCode = 1; })
  .finally(() => pool.end());

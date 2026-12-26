// Starts the real app on a free port with its own temporary database, so test
// files can run at the same time and never touch your real data.
const mysql = require('mysql2/promise');

const ADMIN = { email: 'admin@test.local', password: 'test-admin-password' };

async function startTestServer(name) {
  // Set before loading the app: values here win over the ones in .env
  Object.assign(process.env, {
    DB_NAME: `fundttrack_test_${name}`,
    JWT_SECRET: 'test-secret-test-secret-test-secret-123',
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    NODE_ENV: 'test',
  });
  const config = require('../../backend/config/env');
  const { setup } = require('../../scripts/setup-db');
  await setup({ reset: true });
  const { pool, query } = require('../../backend/config/db');
  const server = await new Promise((resolve) => {
    const s = require('../../backend/app').listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;

  // A tiny browser stand-in: remembers its login cookie between calls.
  function client() {
    let cookie = '';
    return async (method, path, body) => {
      const response = await fetch(`${base}/api${path}`, {
        method,
        headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
      });
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      return { status: response.status, data: await response.json(), headers: response.headers };
    };
  }

  async function adminClient() {
    const call = client();
    const { status } = await call('POST', '/auth/login', ADMIN);
    if (status !== 200) throw new Error('Test admin could not log in');
    return call;
  }

  async function stop() {
    server.closeAllConnections();
    await new Promise((resolve) => { server.close(resolve); });
    await pool.end();
    const { database, ...login } = config.db;
    const connection = await mysql.createConnection(login);
    await connection.query(`DROP DATABASE IF EXISTS \`${database}\``);
    await connection.end();
  }

  return { base, client, adminClient, query, stop, ADMIN };
}

module.exports = { startTestServer };

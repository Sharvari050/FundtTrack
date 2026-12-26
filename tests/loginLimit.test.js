// In its own file because it blocks further logins on its test server.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers/testServer');

let app;
before(async () => { app = await startTestServer('loginlimit'); });
after(() => app.stop());

test('repeated wrong passwords are blocked', async () => {
  const call = app.client();
  const attempt = () => call('POST', '/auth/login', { email: app.ADMIN.email, password: 'wrong-password' });
  const statuses = (await Promise.all(Array.from({ length: 12 }, attempt))).map((r) => r.status);
  assert.ok(statuses.includes(401));
  assert.ok(statuses.includes(429));
});

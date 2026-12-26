const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers/testServer');

let app;
before(async () => { app = await startTestServer('auth'); });
after(() => app.stop());

test('administrator can log in, and the cookie is protected', async () => {
  const call = app.client();
  const { status, data, headers } = await call('POST', '/auth/login', app.ADMIN);
  assert.equal(status, 200);
  assert.equal(data.user.role, 'admin');
  assert.equal(data.user.password_hash, undefined);
  assert.match(headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/i);
  assert.equal((await call('GET', '/auth/session')).data.user.email, app.ADMIN.email);
  await call('POST', '/auth/logout');
  assert.equal((await call('GET', '/auth/session')).data.user, null);
});

test('passwords are stored as bcrypt hashes', async () => {
  const [user] = await app.query("SELECT password_hash FROM users WHERE role = 'admin'");
  assert.match(user.password_hash, /^\$2[aby]\$12\$/);
});

test('registering always creates a public user, even when asking for admin', async () => {
  const call = app.client();
  const { status, data } = await call('POST', '/auth/register',
    { full_name: 'Test Parent', email: 'Parent@test.local', password: 'a-long-password', role: 'admin' });
  assert.equal(status, 201);
  assert.equal(data.user.role, 'public');
  const [row] = await app.query("SELECT role FROM users WHERE email = 'parent@test.local'");
  assert.equal(row.role, 'public');
  const again = await call('POST', '/auth/register', { full_name: 'Copy', email: 'parent@test.local', password: 'a-long-password' });
  assert.equal(again.status, 409);
});

test('weak passwords and invalid emails are refused', async () => {
  const call = app.client();
  assert.equal((await call('POST', '/auth/register', { full_name: 'Abc', email: 'a@b.co', password: 'short' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { full_name: 'Abc', email: 'nope', password: 'a-long-password' })).status, 400);
});

test('every admin address refuses visitors (401) and public users (403)', async () => {
  const visitor = app.client();
  const member = app.client();
  await member('POST', '/auth/register', { full_name: 'Member', email: 'member@test.local', password: 'a-long-password' });
  const adminOnly = [
    ...['departments', 'projects', 'vendors', 'allocations'].flatMap((p) => [['POST', `/${p}`], ['PUT', `/${p}/1`], ['DELETE', `/${p}/1`]]),
    ['POST', '/transactions'], ['PUT', '/transactions/1'],
    ['GET', '/verification'], ['POST', '/verification/1'],
    ['GET', '/feedback'], ['PUT', '/feedback/1'],
  ];
  for (const [method, path] of adminOnly) {
    assert.equal((await visitor(method, path)).status, 401, `visitor ${method} ${path}`);
    assert.equal((await member(method, path)).status, 403, `member ${method} ${path}`);
  }
});

test('a disabled account loses access immediately', async () => {
  const call = app.client();
  await call('POST', '/auth/register', { full_name: 'Leaver', email: 'leaver@test.local', password: 'a-long-password' });
  await app.query("UPDATE users SET is_active = FALSE WHERE email = 'leaver@test.local'");
  assert.equal((await call('GET', '/auth/session')).data.user, null);
});

test('unknown addresses and broken JSON give clean errors', async () => {
  assert.equal((await app.client()('GET', '/nothing')).status, 404);
  const broken = await fetch(`${app.base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(broken.status, 400);
  assert.equal((await broken.json()).error, 'The request is not valid JSON.');
  assert.equal((await fetch(`${app.base}/api/auth/login`, { method: 'POST' })).status, 400);
});

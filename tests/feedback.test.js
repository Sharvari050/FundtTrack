const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers/testServer');

let app;
before(async () => { app = await startTestServer('feedback'); });
after(() => app.stop());

test('a visitor can report a transaction and follow the reply', async () => {
  const visitor = app.client();
  const admin = await app.adminClient();
  const report = { type: 'questionable_transaction', subject: 'High amount', message: 'Please check this payment.', name: 'Asha', email: 'asha@test.local' };
  assert.equal((await visitor('POST', '/feedback', report)).status, 400, 'transaction ID is needed');
  const sent = await visitor('POST', '/feedback', { ...report, transaction_code: 'TXN-2026-00005' });
  assert.equal(sent.status, 201);
  const code = sent.data.reference_code;

  const [item] = (await admin('GET', '/feedback?status=submitted&type=questionable_transaction')).data;
  assert.equal(item.transaction_code, 'TXN-2026-00005');
  assert.equal((await admin('PUT', `/feedback/${item.id}`, { status: 'resolved', admin_response: 'Checked.' })).status, 200);

  const { data } = await visitor('GET', `/feedback/status/${code.toLowerCase()}`);
  assert.equal(data.status, 'resolved');
  assert.equal(data.admin_response, 'Checked.');
  for (const secret of ['name', 'email', 'message']) assert.equal(data[secret], undefined, secret);
  assert.equal((await visitor('GET', '/feedback/status/FB-NOTHERE')).status, 404);
});

test('a logged-in user sees only their own feedback', async () => {
  const [one, two] = [app.client(), app.client()];
  await one('POST', '/auth/register', { full_name: 'User One', email: 'one@test.local', password: 'a-long-password' });
  await two('POST', '/auth/register', { full_name: 'User Two', email: 'two@test.local', password: 'a-long-password' });
  await one('POST', '/feedback', { type: 'suggestion', subject: 'An idea', message: 'More charts please.' });
  assert.equal((await one('GET', '/feedback/mine')).data.length, 1);
  assert.equal((await two('GET', '/feedback/mine')).data.length, 0);
  assert.equal((await app.client()('GET', '/feedback/mine')).status, 401);
});

test('invalid feedback is refused', async () => {
  const visitor = app.client();
  assert.equal((await visitor('POST', '/feedback', { type: 'other', subject: 'Hello', message: 'Long enough text' })).status, 400);
  assert.equal((await visitor('POST', '/feedback', { type: 'feedback', subject: 'Hello', message: 'short' })).status, 400);
});

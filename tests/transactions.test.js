// Transactions, verification, budget alerts and dashboard figures
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers/testServer');

let app; let admin; let visitor;
before(async () => {
  app = await startTestServer('transactions');
  admin = await app.adminClient();
  visitor = app.client();
});
after(() => app.stop());

const payment = (changes) => ({
  transaction_date: '2026-12-01', project_id: 12, vendor_id: 1, amount: 1000, description: 'Test payment', payment_status: 'paid', ...changes,
});

test('dashboard figures agree with the database and with each other', async () => {
  const { data: s } = await visitor('GET', '/dashboard/summary');
  assert.equal(s.total_allocated, 48000000);
  assert.equal(s.total_utilized, 29140000);
  assert.equal(s.total_remaining, 18860000);
  assert.deepEqual([s.departments, s.projects, s.vendors, s.transactions], [6, 12, 10, 41]);
  assert.equal(s.recent_transactions[0].transaction_code, 'TXN-2026-00041');

  const { data: c } = await visitor('GET', '/dashboard/charts');
  const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
  assert.equal(sum(c.departments, 'utilized_amount'), s.total_utilized);
  assert.equal(sum(c.months, 'amount'), s.total_utilized);
  assert.equal(c.months.length, 9);

  const { data: k } = await visitor('GET', '/dashboard/sankey');
  for (const level of [0, 1, 2]) {
    const ids = k.nodes.filter((n) => n.level === level).map((n) => n.id);
    assert.equal(sum(k.links.filter((l) => ids.includes(l.source)), 'value'), s.total_utilized, `level ${level}`);
  }
  const one = (await visitor('GET', '/dashboard/sankey?department=1')).data;
  assert.equal(one.links.find((l) => l.source === 'institution').value, 6890000);
});

test('alerts: 80% warning, fully utilized and exceeded', async () => {
  const { data } = await visitor('GET', '/dashboard/alerts');
  assert.deepEqual(data.map((p) => [p.project_code, p.alert.level]), [
    ['PRJ-00008', 'exceeded'], ['PRJ-00005', 'fully_utilized'], ['PRJ-00002', 'warning'], ['PRJ-00009', 'warning']]);
});

test('alerts change exactly at the limits as payments are saved', async () => {
  // Project 12 has a budget of 2,200,000 and no payments yet.
  const { data: created } = await admin('POST', '/transactions', payment({ amount: 1759999.99 }));
  assert.equal(created.alert, null);
  assert.match(created.code, /^TXN-2026-\d{5}$/);
  const level = async (amount, status = 'paid') => (await admin('PUT', `/transactions/${created.id}`, payment({ amount, payment_status: status }))).data.alert?.level;
  assert.equal(await level(1760000), 'warning');
  assert.equal(await level(2199999.99), 'warning');
  assert.equal(await level(2200000), 'fully_utilized');
  assert.equal(await level(2200000.01), 'exceeded');
  assert.equal(await level(2200000.01, 'pending'), undefined, 'unpaid money is not spent');
});

test('transactions: search, filters and pages', async () => {
  const total = async (q) => (await visitor('GET', `/transactions?${q}`)).data.total;
  assert.equal(await total('department=1'), 9);
  assert.equal(await total('project=1'), 5);
  assert.equal(await total('vendor=10'), 3);
  assert.equal(await total('payment_status=failed'), 1);
  assert.equal(await total('verification_status=rejected'), 2);
  assert.equal(await total('department=1&vendor=2&verification_status=verified'), 3);
  assert.equal(await total('search=TXN-2026-00005'), 1);
  assert.equal(await total('from=2026-04-01&to=2026-04-30'), 3);
  const page = (await visitor('GET', '/transactions?limit=10&page=2')).data;
  assert.equal(page.items.length, 10);
  assert.equal((await visitor('GET', '/transactions?page=0')).status, 400);
  const { data } = await visitor('GET', '/transactions/1');
  for (const field of ['transaction_code', 'transaction_date', 'department_name', 'project_name', 'vendor_name', 'amount', 'description', 'payment_status', 'verification_status']) {
    assert.ok(data[field], field);
  }
});

test('transactions: invalid or impossible values are refused', async () => {
  for (const change of [{ amount: 0 }, { project_id: 999 }, { vendor_id: 999 }, { payment_status: 'done' }, { transaction_date: '2099-01-01' }, { description: '' }]) {
    assert.equal((await admin('POST', '/transactions', payment(change))).status, 400, JSON.stringify(change));
  }
  const { data: vendor } = await admin('POST', '/vendors', { name: 'Closed Vendor', category: 'Test', is_active: false });
  assert.equal((await admin('POST', '/transactions', payment({ vendor_id: vendor.id }))).status, 400);
  assert.equal((await admin('DELETE', '/transactions/1')).status, 404, 'transactions cannot be deleted');
});

test('verification: status, reason, history and reset after editing', async () => {
  const { data: t } = await admin('POST', '/transactions', payment());
  const verify = (body) => admin('POST', `/verification/${t.id}`, body);
  assert.equal((await verify({ status: 'rejected' })).status, 400, 'needs a reason');
  assert.equal((await verify({ status: 'audited' })).status, 400);
  assert.equal((await verify({ status: 'verified', remarks: 'Invoice checked' })).status, 200);
  assert.equal((await verify({ status: 'verified' })).status, 409);

  assert.equal((await admin('PUT', `/transactions/${t.id}`, payment())).data.verification_reset, false, 'nothing changed');
  assert.equal((await admin('PUT', `/transactions/${t.id}`, payment({ amount: 2000 }))).data.verification_reset, true);
  assert.equal((await verify({ status: 'rejected', remarks: 'Wrong amount' })).status, 200);

  const { data } = await visitor('GET', `/transactions/${t.id}`);
  assert.equal(data.verification_status, 'rejected');
  assert.deepEqual(data.history.map((h) => `${h.previous_status}>${h.new_status}`),
    ['pending>rejected', 'verified>pending', 'pending>verified']);
  assert.equal((await admin('GET', '/verification')).data[0].transaction_code, data.transaction_code);
});

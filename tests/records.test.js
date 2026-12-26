// Departments, allocations, projects and vendors
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startTestServer } = require('./helpers/testServer');

let app; let admin; let visitor;
before(async () => {
  app = await startTestServer('records');
  admin = await app.adminClient();
  visitor = app.client();
});
after(() => app.stop());

const project = (changes) => ({
  department_id: 1, name: 'Test project', approved_budget: 100000, status: 'active', start_date: '2026-05-01', ...changes,
});

test('departments: list, search, details', async () => {
  assert.equal((await visitor('GET', '/departments')).data.length, 6);
  const found = (await visitor('GET', '/departments?search=librar')).data;
  assert.deepEqual(found.map((d) => d.code), ['LIB']);
  assert.equal((await visitor('GET', '/departments?search=%25')).data.length, 0, '% is searched as text');
  const { data } = await visitor('GET', '/departments/1');
  assert.equal(data.projects.length, 2);
  assert.equal(data.allocated_amount, 10000000);
  assert.equal(data.utilized_amount, 6890000);
  assert.equal((await visitor('GET', '/departments/999')).status, 404);
  assert.equal((await visitor('GET', '/departments/abc')).status, 400);
});

test('search text cannot change the SQL', async () => {
  const { status, data } = await visitor('GET', `/departments?search=${encodeURIComponent("' OR 1=1 -- ")}`);
  assert.equal(status, 200);
  assert.equal(data.length, 0);
});

test('departments: create, edit, duplicate, delete rules', async () => {
  const body = { code: 'tst', name: 'Test Department', head_name: 'Dr. Test' };
  const created = await admin('POST', '/departments', body);
  assert.equal(created.status, 201);
  assert.equal((await admin('POST', '/departments', body)).status, 409);
  const { id } = created.data;
  assert.equal((await admin('PUT', `/departments/${id}`, { ...body, name: 'Renamed' })).status, 200);
  assert.equal((await visitor('GET', `/departments/${id}`)).data.name, 'Renamed');
  assert.equal((await admin('DELETE', `/departments/${id}`)).status, 200);
  assert.equal((await admin('DELETE', '/departments/1')).status, 409, 'in use');
  const invalid = await admin('POST', '/departments', { code: 'A B' });
  assert.equal(invalid.status, 400);
  assert.deepEqual(Object.keys(invalid.data.fields), ['code', 'name', 'head_name']);
});

test('projects: filters and budget figures', async () => {
  assert.equal((await visitor('GET', '/projects?status=completed')).data.length, 2);
  assert.equal((await visitor('GET', '/projects?department=5')).data.length, 2);
  assert.equal((await visitor('GET', '/projects?status=bad')).status, 400);
  const { data } = await visitor('GET', '/projects/1');
  assert.equal(data.remaining_budget, 1610000);
  assert.equal(data.transactions.length, 5);
});

test('projects: cannot use more than the department was allocated', async () => {
  // Department 1 has 10,000,000 allocated and 9,000,000 already committed.
  const created = await admin('POST', '/projects', project({ approved_budget: 1000000 }));
  assert.equal(created.status, 201);
  assert.match(created.data.code, /^PRJ-\d{5}$/);
  assert.equal((await admin('POST', '/projects', project({ approved_budget: 0.01 }))).status, 400);
  assert.equal((await admin('PUT', `/projects/${created.data.id}`, project({ approved_budget: 1000001 }))).status, 400);
  assert.equal((await visitor('GET', `/projects/${created.data.id}`)).data.approved_budget, 1000000, 'failed edit was undone');

  assert.equal((await admin('DELETE', `/projects/${created.data.id}`)).status, 200);
  // Two admins at the same moment: only one may take the last 1,000,000.
  const race = await Promise.all([1, 2].map((n) => admin('POST', '/projects', project({ name: `Race ${n}`, approved_budget: 700000 }))));
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 400]);
  await admin('DELETE', `/projects/${race.find((r) => r.status === 201).data.id}`);
});

test('projects: invalid values are refused', async () => {
  const invalid = [{ approved_budget: -5 }, { approved_budget: '1e5' }, { approved_budget: 1.234 }, { start_date: '2026-02-31' },
    { end_date: '2026-04-01' }, { department_id: 999 }, { name: 'x'.repeat(151) }, { name: { a: 1 } }];
  for (const change of invalid) {
    assert.equal((await admin('POST', '/projects', project(change))).status, 400, JSON.stringify(change).slice(0, 60));
  }
  assert.equal((await admin('DELETE', '/projects/1')).status, 409, 'has transactions');
});

test('allocations: add, edit and protect committed funds', async () => {
  const body = { department_id: 3, financial_year: '2026-27', source: 'Test grant', amount: 500000, allocated_on: '2026-07-01' };
  const created = await admin('POST', '/allocations', body);
  assert.equal(created.status, 201);
  assert.equal((await visitor('GET', '/departments/3')).data.allocated_amount, 4500000);
  assert.equal((await admin('PUT', `/allocations/${created.data.id}`, { ...body, amount: 600000 })).status, 200);
  assert.equal((await admin('DELETE', `/allocations/${created.data.id}`)).status, 200);
  const [main] = (await visitor('GET', '/allocations?department=3')).data;
  assert.equal((await admin('DELETE', `/allocations/${main.id}`)).status, 400, 'projects depend on it');
  assert.equal((await visitor('GET', '/allocations?department=3')).data.length, 1);
  assert.equal((await admin('POST', '/allocations', { ...body, financial_year: '2026-29' })).status, 400);
});

test('vendors: details, payments and private contact data', async () => {
  const seenByPublic = (await visitor('GET', '/vendors/1')).data;
  assert.equal(seenByPublic.email, undefined);
  assert.equal(seenByPublic.contact_person, undefined);
  assert.equal(seenByPublic.projects.length, 2);
  assert.equal(seenByPublic.payments.length, 4);
  assert.equal((await admin('GET', '/vendors/1')).data.email, 'sales@nimbus.example');
  assert.ok((await visitor('GET', '/vendors')).data.every((v) => !('phone' in v)));
});

test('vendors: create, edit, delete', async () => {
  const created = await admin('POST', '/vendors', { name: 'Test Vendor', category: 'Testing' });
  assert.equal(created.status, 201);
  const { id } = created.data;
  assert.equal((await admin('PUT', `/vendors/${id}`, { name: 'Test Vendor', category: 'Testing', is_active: false })).status, 200);
  assert.equal((await visitor('GET', `/vendors/${id}`)).data.is_active, false);
  assert.equal((await admin('DELETE', `/vendors/${id}`)).status, 200);
  assert.equal((await admin('DELETE', '/vendors/1')).status, 409);
});

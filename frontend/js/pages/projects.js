import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, date, badge, meter } from '../format.js';
import { $, table, toast, openForm, confirmAction, detailPanel, watchFilters, latestOnly, addOptions } from '../ui.js';
import { projectColumns as p, transactionColumns as t } from '../tables.js';

const STATUSES = [['planned', 'Planned'], ['active', 'Active'], ['on_hold', 'On hold'], ['completed', 'Completed']];

const { isAdmin } = await startPage();
const readFilters = watchFilters($('#filters'), (values) => load(values));
const departments = await api.get('/departments').catch(() => []);
addOptions($('#department'), departments.map((d) => [d.id, d.name]));
addOptions($('#status'), STATUSES);

const load = latestOnly($('#list'), async (values) => table([
  { title: 'Project', cell: (r) => `<button class="link-button" data-open="${r.id}">${esc(r.name)}</button><span class="sub">${esc(r.project_code)}, ${esc(r.department_name)}</span>` },
  p.budget, p.utilized, p.remaining, p.meter, p.status,
  { title: 'Alert', cell: (r) => (r.alert ? badge(r.alert.level) : '<span class="muted">None</span>') },
], await api.get(`/projects${toQuery(values)}`), 'No projects match these filters.'));

const panel = detailPanel(async (id) => {
  const project = await api.get(`/projects/${id}`);
  return {
    title: project.name,
    subtitle: `${esc(project.project_code)}, ${esc(project.department_name)}`,
    body: `
      <div class="actions">${badge(project.status)} ${project.alert ? badge(project.alert.level) : ''}</div>
      ${project.alert ? `<p class="section">${esc(project.alert.message)}</p>` : ''}
      ${project.description ? `<p class="section">${esc(project.description)}</p>` : ''}
      <dl class="facts section">
        <div><dt>Approved budget</dt><dd>${money(project.approved_budget)}</dd></div>
        <div><dt>Utilized</dt><dd>${money(project.utilized_amount)}</dd></div>
        <div><dt>Remaining</dt><dd>${money(project.remaining_budget)}</dd></div>
        <div><dt>Start date</dt><dd>${date(project.start_date)}</dd></div>
        <div><dt>End date</dt><dd>${date(project.end_date)}</dd></div>
      </dl>
      <div class="section">${meter(project)}</div>
      <div class="section"><h3>Transactions</h3>${table([t.code, t.date, t.vendor, t.amount, t.payment, t.verification], project.transactions, 'No transactions have been recorded for this project.')}</div>
      ${isAdmin ? '<div class="form-actions"><button class="btn btn-danger" id="delete">Delete</button><button class="btn btn-primary" id="edit">Edit project</button></div>' : ''}`,
    onReady: (dialog) => {
      $('#edit', dialog)?.addEventListener('click', () => edit(project));
      $('#delete', dialog)?.addEventListener('click', () => remove(project));
    },
  };
});

function edit(project = {}) {
  openForm({
    title: project.id ? 'Edit project' : 'Add project',
    submitLabel: project.id ? 'Save changes' : 'Add project',
    fields: [
      { name: 'name', label: 'Name', value: project.name, required: true, full: true, attrs: 'maxlength="150"' },
      { name: 'department_id', label: 'Department', type: 'select', value: project.department_id, required: true, full: true,
        options: departments.map((d) => [d.id, `${d.name} (${money(d.uncommitted_amount)} available)`]) },
      { name: 'approved_budget', label: 'Approved budget (₹)', type: 'number', value: project.approved_budget, required: true, attrs: 'min="0.01" step="0.01"' },
      { name: 'status', label: 'Status', type: 'select', value: project.status, required: true, options: STATUSES },
      { name: 'start_date', label: 'Start date', type: 'date', value: project.start_date, required: true },
      { name: 'end_date', label: 'End date', type: 'date', value: project.end_date },
      { name: 'description', label: 'Description', type: 'textarea', value: project.description, full: true, attrs: 'maxlength="500"' },
    ],
    save: async (values) => {
      const { id } = project.id ? await api.put(`/projects/${project.id}`, values) : await api.post('/projects', values);
      toast(project.id ? 'Changes saved.' : 'Project added.');
      refresh();
      panel.open(id);
    },
  });
}

async function remove(project) {
  if (!await confirmAction({ title: 'Delete project?', message: `“${project.name}” will be removed permanently.`, action: 'Delete project' })) return;
  try {
    await api.delete(`/projects/${project.id}`);
    panel.close();
    toast('Project deleted.');
    refresh();
  } catch (error) { toast(error.message, 'bad'); }
}

async function refresh() {
  load(readFilters());
  // The money still available per department has changed too.
  departments.splice(0, departments.length, ...await api.get('/departments').catch(() => departments));
}

$('#add').hidden = !isAdmin;
$('#add').addEventListener('click', () => edit());
load(readFilters());

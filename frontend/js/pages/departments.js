import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, date } from '../format.js';
import { $, table, toast, openForm, confirmAction, detailPanel, watchFilters, latestOnly } from '../ui.js';
import { projectColumns as p } from '../tables.js';

const { isAdmin } = await startPage();
const readFilters = watchFilters($('#filters'), (values) => load(values));

const load = latestOnly($('#list'), async (values) => {
  const rows = await api.get(`/departments${toQuery(values)}`);
  return table([
    { title: 'Department', cell: (d) => `<button class="link-button" data-open="${d.id}">${esc(d.name)}</button><span class="sub">${esc(d.code)}, led by ${esc(d.head_name)}</span>` },
    { title: 'Projects', numeric: true, cell: (d) => d.project_count },
    { title: 'Allocated', numeric: true, cell: (d) => money(d.allocated_amount) },
    { title: 'Utilized', numeric: true, cell: (d) => money(d.utilized_amount) },
    { title: 'Remaining', numeric: true, cell: (d) => money(d.remaining_amount) },
  ], rows, 'No departments match your search.');
});

const panel = detailPanel(async (id) => {
  const d = await api.get(`/departments/${id}`);
  return {
    title: d.name,
    subtitle: `${esc(d.code)}, led by ${esc(d.head_name)}`,
    body: `
      ${d.description ? `<p>${esc(d.description)}</p>` : ''}
      <dl class="facts section">
        <div><dt>Allocated</dt><dd>${money(d.allocated_amount)}</dd></div>
        <div><dt>Utilized</dt><dd>${money(d.utilized_amount)}</dd></div>
        <div><dt>Remaining</dt><dd>${money(d.remaining_amount)}</dd></div>
        <div><dt>Not yet given to projects</dt><dd>${money(d.uncommitted_amount)}</dd></div>
      </dl>
      <div class="section"><h3>Projects</h3>${table([p.name, p.budget, p.utilized, p.meter, p.status], d.projects, 'This department has no projects yet.')}</div>
      <div class="section"><h3>Funds received</h3>${table([
        { title: 'Date', cell: (a) => `<span class="nowrap">${date(a.allocated_on)}</span>` },
        { title: 'Source', cell: (a) => `${esc(a.source)}<span class="sub">${esc(a.notes)}</span>` },
        { title: 'Year', cell: (a) => esc(a.financial_year) },
        { title: 'Amount', numeric: true, cell: (a) => money(a.amount) },
      ], d.allocations, 'No funds have been allocated yet.')}</div>
      ${isAdmin ? '<div class="form-actions"><button class="btn btn-danger" id="delete">Delete</button><button class="btn btn-primary" id="edit">Edit department</button></div>' : ''}`,
    onReady: (dialog) => {
      $('#edit', dialog)?.addEventListener('click', () => edit(d));
      $('#delete', dialog)?.addEventListener('click', () => remove(d));
    },
  };
});

function edit(d = {}) {
  openForm({
    title: d.id ? 'Edit department' : 'Add department',
    submitLabel: d.id ? 'Save changes' : 'Add department',
    fields: [
      { name: 'name', label: 'Name', value: d.name, required: true, attrs: 'maxlength="120"' },
      { name: 'code', label: 'Short code', value: d.code, required: true, hint: 'Letters and numbers, such as CSE', attrs: 'maxlength="10"' },
      { name: 'head_name', label: 'Head of department', value: d.head_name, required: true, full: true, attrs: 'maxlength="100"' },
      { name: 'description', label: 'Description', type: 'textarea', value: d.description, full: true, attrs: 'maxlength="500"' },
    ],
    save: async (values) => {
      const { id } = d.id ? await api.put(`/departments/${d.id}`, values) : await api.post('/departments', values);
      toast(d.id ? 'Changes saved.' : 'Department added.');
      load(readFilters());
      panel.open(id);
    },
  });
}

async function remove(d) {
  if (!await confirmAction({ title: 'Delete department?', message: `“${d.name}” will be removed permanently.`, action: 'Delete department' })) return;
  try {
    await api.delete(`/departments/${d.id}`);
    panel.close();
    toast('Department deleted.');
    load(readFilters());
  } catch (error) { toast(error.message, 'bad'); }
}

$('#add').hidden = !isAdmin;
$('#add').addEventListener('click', () => edit());
load(readFilters());

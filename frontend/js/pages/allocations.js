import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, date } from '../format.js';
import { $, table, toast, openForm, confirmAction, watchFilters, latestOnly, addOptions } from '../ui.js';

await startPage({ adminOnly: true });
let rows = [];
const readFilters = watchFilters($('#filters'), (values) => load(values));
const departments = (await api.get('/departments').catch(() => [])).map((d) => [d.id, d.name]);
addOptions($('#department'), departments);

const load = latestOnly($('#list'), async (values) => {
  rows = await api.get(`/allocations${toQuery(values)}`);
  return table([
    { title: 'Date', cell: (a) => `<span class="nowrap">${date(a.allocated_on)}</span>` },
    { title: 'Department', cell: (a) => `<a href="departments.html?id=${a.department_id}">${esc(a.department_name)}</a>` },
    { title: 'Source', cell: (a) => `${esc(a.source)}<span class="sub">${esc(a.notes)}</span>` },
    { title: 'Year', cell: (a) => esc(a.financial_year) },
    { title: 'Amount', numeric: true, cell: (a) => money(a.amount) },
    { title: 'Actions', cell: (a) => `<div class="actions"><button class="btn btn-small" data-edit="${a.id}">Edit</button><button class="btn btn-small btn-danger" data-delete="${a.id}">Delete</button></div>` },
  ], rows, 'No funds have been allocated yet.');
});

function edit(a = {}) {
  openForm({
    title: a.id ? 'Edit allocation' : 'Allocate funds',
    submitLabel: a.id ? 'Save changes' : 'Allocate funds',
    fields: [
      { name: 'department_id', label: 'Department', type: 'select', value: a.department_id, required: true, full: true, options: departments },
      { name: 'amount', label: 'Amount (₹)', type: 'number', value: a.amount, required: true, attrs: 'min="0.01" step="0.01"' },
      { name: 'financial_year', label: 'Financial year', value: a.financial_year, required: true, hint: 'Such as 2026-27', attrs: 'maxlength="7"' },
      { name: 'source', label: 'Source of funds', value: a.source, required: true, attrs: 'maxlength="120"' },
      { name: 'allocated_on', label: 'Date', type: 'date', value: a.allocated_on, required: true },
      { name: 'notes', label: 'Notes', value: a.notes, full: true, attrs: 'maxlength="255"' },
    ],
    save: async (values) => {
      if (a.id) await api.put(`/allocations/${a.id}`, values);
      else await api.post('/allocations', values);
      toast(a.id ? 'Changes saved.' : 'Funds allocated.');
      load(readFilters());
    },
  });
}

$('#list').addEventListener('click', async ({ target }) => {
  const find = (id) => rows.find((a) => a.id === Number(id));
  if (target.dataset.edit) edit(find(target.dataset.edit));
  if (target.dataset.delete) {
    const a = find(target.dataset.delete);
    if (!await confirmAction({ title: 'Delete allocation?', message: `${money(a.amount)} for ${a.department_name} will be removed permanently.`, action: 'Delete allocation' })) return;
    try {
      await api.delete(`/allocations/${a.id}`);
      toast('Allocation deleted.');
      load(readFilters());
    } catch (error) { toast(error.message, 'bad'); }
  }
});
$('#add').addEventListener('click', () => edit());
load(readFilters());

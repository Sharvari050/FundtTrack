import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, badge } from '../format.js';
import { $, table, toast, openForm, confirmAction, detailPanel, watchFilters, latestOnly } from '../ui.js';
import { transactionColumns as t } from '../tables.js';

const { isAdmin } = await startPage();
const readFilters = watchFilters($('#filters'), (values) => load(values));

const load = latestOnly($('#list'), async (values) => table([
  { title: 'Vendor', cell: (v) => `<button class="link-button" data-open="${v.id}">${esc(v.name)}</button><span class="sub">${esc(v.vendor_code)}</span>` },
  { title: 'Category', cell: (v) => esc(v.category) },
  { title: 'Projects', numeric: true, cell: (v) => v.project_count },
  { title: 'Transactions', numeric: true, cell: (v) => v.transaction_count },
  { title: 'Total paid', numeric: true, cell: (v) => money(v.total_paid) },
  { title: 'Status', cell: (v) => badge(v.is_active ? 'active' : 'inactive') },
], await api.get(`/vendors${toQuery(values)}`), 'No vendors match your search.'));

const panel = detailPanel(async (id) => {
  const v = await api.get(`/vendors/${id}`);
  const fact = (label, value) => `<div><dt>${label}</dt><dd>${esc(value || 'Not given')}</dd></div>`;
  return {
    title: v.name,
    subtitle: `${esc(v.vendor_code)}, ${esc(v.category)}`,
    body: `
      <div class="actions">${badge(v.is_active ? 'active' : 'inactive')}</div>
      <dl class="facts section">
        <div><dt>Total paid</dt><dd>${money(v.total_paid)}</dd></div>
        ${fact('Address', v.address)}
        ${isAdmin ? fact('Contact person', v.contact_person) + fact('Email', v.email) + fact('Phone', v.phone) : ''}
      </dl>
      <div class="section"><h3>Projects</h3>${table([
        { title: 'Project', cell: (p) => `<a href="projects.html?id=${p.id}">${esc(p.name)}</a><span class="sub">${esc(p.department_name)}</span>` },
        { title: 'Paid to this vendor', numeric: true, cell: (p) => money(p.paid_amount) },
      ], v.projects, 'This vendor has not worked on any projects yet.')}</div>
      <div class="section"><h3>Payment history</h3>${table([t.code, t.date, t.description, t.amount, t.payment, t.verification], v.payments, 'No payments have been recorded.')}</div>
      ${isAdmin ? '<div class="form-actions"><button class="btn btn-danger" id="delete">Delete</button><button class="btn btn-primary" id="edit">Edit vendor</button></div>' : ''}`,
    onReady: (dialog) => {
      $('#edit', dialog)?.addEventListener('click', () => edit(v));
      $('#delete', dialog)?.addEventListener('click', () => remove(v));
    },
  };
});

function edit(v = {}) {
  openForm({
    title: v.id ? 'Edit vendor' : 'Add vendor',
    submitLabel: v.id ? 'Save changes' : 'Add vendor',
    fields: [
      { name: 'name', label: 'Name', value: v.name, required: true, full: true, attrs: 'maxlength="150"' },
      { name: 'category', label: 'Category', value: v.category, required: true, hint: 'What the vendor supplies', attrs: 'maxlength="80"' },
      { name: 'is_active', label: 'Status', type: 'select', value: v.is_active ?? true, required: true, options: [[true, 'Active'], [false, 'Inactive']] },
      { name: 'contact_person', label: 'Contact person', value: v.contact_person, hint: 'Contact details are visible to administrators only', attrs: 'maxlength="100"' },
      { name: 'phone', label: 'Phone', type: 'tel', value: v.phone, attrs: 'maxlength="20"' },
      { name: 'email', label: 'Email', type: 'email', value: v.email, full: true, attrs: 'maxlength="150"' },
      { name: 'address', label: 'Address', value: v.address, full: true, hint: 'Shown publicly', attrs: 'maxlength="255"' },
    ],
    save: async (values) => {
      const { id } = v.id ? await api.put(`/vendors/${v.id}`, values) : await api.post('/vendors', values);
      toast(v.id ? 'Changes saved.' : 'Vendor added.');
      load(readFilters());
      panel.open(id);
    },
  });
}

async function remove(v) {
  if (!await confirmAction({ title: 'Delete vendor?', message: `“${v.name}” will be removed permanently.`, action: 'Delete vendor' })) return;
  try {
    await api.delete(`/vendors/${v.id}`);
    panel.close();
    toast('Vendor deleted.');
    load(readFilters());
  } catch (error) { toast(error.message, 'bad'); }
}

$('#add').hidden = !isAdmin;
$('#add').addEventListener('click', () => edit());
load(readFilters());

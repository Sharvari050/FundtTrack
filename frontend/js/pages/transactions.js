import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, date, badge } from '../format.js';
import { $, table, toast, openForm, detailPanel, watchFilters, latestOnly, addOptions } from '../ui.js';
import { transactionColumns as t } from '../tables.js';
import { openVerifyForm } from '../verify.js';

const PAYMENT = [['pending', 'Pending'], ['paid', 'Paid'], ['failed', 'Failed']];

const { isAdmin, institution } = await startPage();
let page = 1;
const readFilters = watchFilters($('#filters'), () => { page = 1; load(); });
const [departments, projects, vendors] = await Promise.all(
  ['/departments', '/projects', '/vendors'].map((path) => api.get(path).catch(() => [])));
addOptions($('#department'), departments.map((d) => [d.id, d.name]));
addOptions($('#project'), projects.map((p) => [p.id, p.name]));
addOptions($('#vendor'), vendors.map((v) => [v.id, v.name]));

const load = latestOnly($('#list'), async () => {
  const data = await api.get(`/transactions${toQuery({ ...readFilters(), page })}`);
  const openHere = { ...t.code, cell: (r) => `<button class="link-button nowrap" data-open="${r.id}">${esc(r.transaction_code)}</button>` };
  return table([openHere, t.date, t.department, t.project, t.vendor, t.description, t.amount, t.payment, t.verification],
    data.items, 'No transactions match these filters.')
    + `<div class="pager"><span>${data.total} transactions, ${money(data.total_amount)} in total (all payment statuses)</span>
      <span class="actions"><button class="btn btn-small" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Previous</button>
      <span>Page ${data.page} of ${data.pages}</span>
      <button class="btn btn-small" data-page="${page + 1}" ${page >= data.pages ? 'disabled' : ''}>Next</button></span></div>`;
});
$('#list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-page]');
  if (button) { page = Number(button.dataset.page); load(); }
});

const panel = detailPanel(async (id) => {
  const x = await api.get(`/transactions/${id}`);
  return {
    title: x.transaction_code,
    subtitle: date(x.transaction_date),
    body: `
      <dl class="facts">
        <div><dt>Amount</dt><dd>${money(x.amount)}</dd></div>
        <div><dt>Payment</dt><dd>${badge(x.payment_status)}</dd></div>
        <div><dt>Verification</dt><dd>${badge(x.verification_status)}</dd></div>
      </dl>
      <div class="section"><h3>Description</h3><p>${esc(x.description)}</p></div>
      <div class="section"><h3>Path of the money</h3><ol class="flow">
        <li>${esc(institution)}</li>
        <li><a href="departments.html?id=${x.department_id}">${esc(x.department_name)}</a></li>
        <li><a href="projects.html?id=${x.project_id}">${esc(x.project_name)}</a></li>
        <li><a href="vendors.html?id=${x.vendor_id}">${esc(x.vendor_name)}</a></li>
        <li>${esc(x.transaction_code)}</li></ol></div>
      <div class="section"><h3>Utilization</h3><p>${x.utilization_note ? esc(x.utilization_note) : '<span class="muted">The result of this payment has not been recorded yet.</span>'}</p></div>
      <div class="section"><h3>Verification history</h3>${x.history.length ? `<ul class="history">${x.history.map((h) => `
        <li>${badge(h.previous_status)} → ${badge(h.new_status)}
          <span class="sub">${date(h.created_at)}, by ${esc(h.verified_by || 'a former administrator')}</span>
          ${h.remarks ? `<p>${esc(h.remarks)}</p>` : ''}</li>`).join('')}</ul>` : '<p class="muted">This transaction has not been checked yet.</p>'}</div>
      <div class="form-actions">
        <a class="btn" href="feedback.html?transaction=${encodeURIComponent(x.transaction_code)}">Report a concern</a>
        ${isAdmin ? '<button class="btn" id="edit">Edit</button><button class="btn btn-primary" id="verify">Change verification</button>' : ''}
      </div>`,
    onReady: (dialog) => {
      $('#edit', dialog)?.addEventListener('click', () => edit(x));
      $('#verify', dialog)?.addEventListener('click', () => openVerifyForm(x, () => { load(); panel.open(x.id); }));
    },
  };
});

function edit(x = {}) {
  openForm({
    title: x.id ? `Edit ${x.transaction_code}` : 'Add transaction',
    submitLabel: x.id ? 'Save changes' : 'Add transaction',
    fields: [
      { name: 'project_id', label: 'Project', type: 'select', value: x.project_id, required: true, full: true, options: projects.map((p) => [p.id, `${p.name} (${p.department_name})`]) },
      { name: 'vendor_id', label: 'Vendor', type: 'select', value: x.vendor_id, required: true, full: true,
        options: vendors.filter((v) => v.is_active || v.id === x.vendor_id).map((v) => [v.id, v.name]) },
      { name: 'amount', label: 'Amount (₹)', type: 'number', value: x.amount, required: true, attrs: 'min="0.01" step="0.01"' },
      { name: 'transaction_date', label: 'Date', type: 'date', value: x.transaction_date, required: true },
      { name: 'payment_status', label: 'Payment status', type: 'select', value: x.payment_status, required: true, full: true, options: PAYMENT, hint: 'Only paid transactions count as utilized funds' },
      { name: 'description', label: 'Description', value: x.description, required: true, full: true, attrs: 'maxlength="255"' },
      { name: 'utilization_note', label: 'Utilization', value: x.utilization_note, full: true, hint: 'What the money delivered, such as “20 workstations installed”', attrs: 'maxlength="255"' },
    ],
    save: async (values) => {
      const result = x.id ? await api.put(`/transactions/${x.id}`, values) : await api.post('/transactions', values);
      toast(result.verification_reset ? 'Changes saved. Verification was set back to pending.' : 'Transaction saved.');
      if (result.alert) toast(result.alert.message, 'warn');
      load();
      panel.open(result.id);
    },
  });
}

$('#add').hidden = !isAdmin;
$('#add').addEventListener('click', () => edit());
load();

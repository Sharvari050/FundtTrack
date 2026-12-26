import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, date, badge, FEEDBACK_TYPES } from '../format.js';
import { $, toast, openForm, watchFilters, latestOnly, addOptions } from '../ui.js';

const STATUSES = [['submitted', 'Submitted'], ['under_review', 'Under review'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed']];

await startPage({ adminOnly: true });
let rows = [];
const readFilters = watchFilters($('#filters'), (values) => load(values));
addOptions($('#status'), STATUSES);
addOptions($('#type'), Object.entries(FEEDBACK_TYPES));

const load = latestOnly($('#list'), async (values) => {
  rows = await api.get(`/feedback${toQuery(values)}`);
  return rows.map((f) => `<article class="feedback-item">${badge(f.status)}
    <h2>${esc(f.subject)}</h2>
    <span class="sub">${FEEDBACK_TYPES[f.type]} from ${esc(f.name || 'an anonymous visitor')}${f.email ? ` (${esc(f.email)})` : ''}, ${date(f.created_at)}, ${esc(f.reference_code)}</span>
    ${f.transaction_id ? `<p>Transaction: <a href="transactions.html?id=${f.transaction_id}">${esc(f.transaction_code)}</a></p>` : ''}
    <p>${esc(f.message)}</p>
    ${f.admin_response ? `<div class="reply"><strong>Reply:</strong> ${esc(f.admin_response)}</div>` : ''}
    <div class="actions"><button class="btn btn-small" data-reply="${f.id}">Update status and reply</button></div></article>`).join('')
    || '<p class="empty">No feedback matches these filters.</p>';
});

$('#list').addEventListener('click', ({ target }) => {
  if (!target.dataset.reply) return;
  const f = rows.find((r) => r.id === Number(target.dataset.reply));
  openForm({
    title: `Reply to “${f.subject}”`,
    submitLabel: 'Save',
    fields: [
      { name: 'status', label: 'Status', type: 'select', value: f.status, options: STATUSES, required: true, full: true },
      { name: 'admin_response', label: 'Reply', type: 'textarea', value: f.admin_response, full: true, hint: 'Visible to anyone who has the reference code', attrs: 'maxlength="1000"' },
    ],
    save: async (values) => {
      await api.put(`/feedback/${f.id}`, values);
      toast('Feedback updated.');
      load(readFilters());
    },
  });
});
load(readFilters());

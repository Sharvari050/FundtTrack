import { api, toQuery } from '../api.js';
import { startPage } from '../layout.js';
import { esc, date, badge } from '../format.js';
import { $, table, watchFilters, latestOnly } from '../ui.js';
import { transactionColumns as t } from '../tables.js';
import { openVerifyForm } from '../verify.js';

await startPage({ adminOnly: true });
let rows = [];
const readFilters = watchFilters($('#filters'), (values) => load(values));

const load = latestOnly($('#list'), async (values) => {
  const data = await api.get(`/transactions${toQuery({ ...values, limit: 100 })}`);
  rows = data.items;
  return table([t.code, t.date, t.project, t.vendor, t.amount, t.payment, t.verification,
    { title: 'Action', cell: (r) => `<button class="btn btn-small" data-verify="${r.id}">Change status</button>` },
  ], rows, 'No transactions have this status.')
    + (data.total > rows.length ? `<p class="pager">Showing the latest ${rows.length} of ${data.total}. Use the search to find others.</p>` : '');
});

const loadHistory = latestOnly($('#history'), async () => table([
  { title: 'Date', cell: (h) => `<span class="nowrap">${date(h.created_at)}</span>` },
  { title: 'Transaction', cell: (h) => `<a class="nowrap" href="transactions.html?id=${h.transaction_id}">${esc(h.transaction_code)}</a>` },
  { title: 'Change', cell: (h) => `<span class="nowrap">${badge(h.previous_status)} → ${badge(h.new_status)}</span>` },
  { title: 'Remarks', cell: (h) => esc(h.remarks) },
  { title: 'By', cell: (h) => esc(h.verified_by) },
], await api.get('/verification'), 'No checks have been made yet.'));

$('#list').addEventListener('click', ({ target }) => {
  if (!target.dataset.verify) return;
  openVerifyForm(rows.find((r) => r.id === Number(target.dataset.verify)), () => { load(readFilters()); loadHistory(); });
});
load(readFilters());
loadHistory();

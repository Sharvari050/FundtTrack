import { api } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, shortMoney, monthLabel } from '../format.js';
import { $, table, toast, addOptions } from '../ui.js';
import { transactionColumns as t } from '../tables.js';
import { budgetPie, departmentBar, monthlyLine } from '../charts.js';
import { drawSankey } from '../sankey.js';

const go = (page, id) => { location.href = `${page}.html?id=${id}`; };
const percent = (part, whole) => (whole ? `${(part / whole * 100).toFixed(1)}%` : '0%');

function showSummary(s) {
  const card = (label, amount, note) => `<div class="card stat"><p class="label">${label}</p>
    <p class="value">${shortMoney(amount)}</p><p class="note">${note}</p></div>`;
  $('#totals').innerHTML = card('Total allocated budget', s.total_allocated, money(s.total_allocated))
    + card('Total utilized funds', s.total_utilized, `${money(s.total_utilized)}, ${percent(s.total_utilized, s.total_allocated)} of the budget`)
    + card('Remaining funds', s.total_remaining, money(s.total_remaining));
  $('#counts').innerHTML = [['departments', s.departments], ['projects', s.projects], ['vendors', s.vendors]]
    .map(([name, count]) => `<a href="${name}.html"><strong>${count}</strong> ${name}</a>`).join('');
  $('#verified').textContent = `${s.verified_transactions} of ${s.transactions} transactions have been verified by an administrator.`;
  $('#recent').innerHTML = table([t.code, t.date, t.department, t.project, t.vendor, t.amount, t.payment, t.verification],
    s.recent_transactions, 'No transactions have been recorded yet.');

  budgetPie($('#pie'), s);
  $('#pie-table').innerHTML = table([
    { title: 'Part', cell: (r) => r[0] }, { title: 'Amount', numeric: true, cell: (r) => money(r[1]) },
  ], [['Allocated', s.total_allocated], ['Utilized', s.total_utilized], ['Remaining', s.total_remaining]]);
}

function showCharts({ departments, months }) {
  departmentBar($('#bar'), departments, (d) => go('departments', d.id));
  $('#bar-table').innerHTML = table([
    { title: 'Department', cell: (d) => esc(d.name) },
    { title: 'Allocated', numeric: true, cell: (d) => money(d.allocated_amount) },
    { title: 'Spent', numeric: true, cell: (d) => money(d.utilized_amount) },
  ], departments);
  monthlyLine($('#line'), months);
  $('#line-table').innerHTML = table([
    { title: 'Month', cell: (m) => monthLabel(m.month) }, { title: 'Spent', numeric: true, cell: (m) => money(m.amount) },
  ], months);
  addOptions($('#flow-department'), [...departments].sort((a, b) => a.name.localeCompare(b.name)).map((d) => [d.id, d.name]));
}

let stopSankey = () => {};
async function showFlow() {
  const selected = $('#flow-department').value;
  const data = await api.get(`/dashboard/sankey${selected ? `?department=${selected}` : ''}`);
  if (selected !== $('#flow-department').value) return; // the choice changed while loading
  stopSankey();
  stopSankey = drawSankey($('#sankey'), data, (node) => go({ 1: 'departments', 2: 'projects', 3: 'vendors' }[node.level], node.recordId));
  const names = new Map(data.nodes.map((n) => [n.id, n.name]));
  $('#flow-table').innerHTML = table([
    { title: 'From', cell: (l) => esc(names.get(l.source)) },
    { title: 'To', cell: (l) => esc(names.get(l.target)) },
    { title: 'Amount', numeric: true, cell: (l) => money(l.value) },
  ], data.links);
}

await startPage();
const failed = (error) => toast(error.message, 'bad');
$('#flow-department').addEventListener('change', () => showFlow().catch(failed));
await Promise.all([
  api.get('/dashboard/summary').then(showSummary).catch(failed),
  api.get('/dashboard/charts').then(showCharts).catch(failed),
  showFlow().catch(failed),
]);

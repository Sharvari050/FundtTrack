// Table columns that several pages share.
import { esc, money, date, badge, meter } from './format.js';

const link = (page, id, text) => `<a href="${page}.html?id=${id}">${esc(text)}</a>`;

export const transactionColumns = {
  // On the transactions page this opens the side panel; elsewhere it is a link.
  code: { title: 'Transaction ID', cell: (t) => `<span class="nowrap">${link('transactions', t.id, t.transaction_code)}</span>` },
  date: { title: 'Date', cell: (t) => `<span class="nowrap">${date(t.transaction_date)}</span>` },
  department: { title: 'Department', cell: (t) => esc(t.department_name) },
  project: { title: 'Project', cell: (t) => link('projects', t.project_id, t.project_name) },
  vendor: { title: 'Vendor', cell: (t) => link('vendors', t.vendor_id, t.vendor_name) },
  description: { title: 'Description', cell: (t) => esc(t.description) },
  amount: { title: 'Amount', numeric: true, cell: (t) => money(t.amount) },
  payment: { title: 'Payment', cell: (t) => badge(t.payment_status) },
  verification: { title: 'Verification', cell: (t) => badge(t.verification_status) },
};

export const projectColumns = {
  name: { title: 'Project', cell: (p) => `${link('projects', p.id, p.name)}<span class="sub">${esc(p.project_code)}</span>` },
  budget: { title: 'Approved budget', numeric: true, cell: (p) => money(p.approved_budget) },
  utilized: { title: 'Utilized', numeric: true, cell: (p) => money(p.utilized_amount) },
  remaining: { title: 'Remaining', numeric: true, cell: (p) => money(p.remaining_budget) },
  meter: { title: 'Budget used', cell: (p) => meter(p) },
  status: { title: 'Status', cell: (p) => badge(p.status) },
};

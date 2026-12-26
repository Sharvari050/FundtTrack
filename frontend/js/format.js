// Turns raw data into safe, readable text.

// ALWAYS wrap database text in esc() before putting it into HTML. It stops
// text such as "<script>" from being treated as code (this prevents XSS).
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const full = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const money = (amount) => full.format(amount);

// Large amounts in lakh and crore: 29140000 -> ₹2.91 crore
export function shortMoney(amount) {
  const size = Math.abs(amount);
  const round = (n) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (size >= 1e7) return `₹${round(amount / 1e7)} crore`;
  if (size >= 1e5) return `₹${round(amount / 1e5)} lakh`;
  return money(amount);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-04-16' or '2026-04-16 11:00:00' -> 16 Apr 2026
export function date(text) {
  if (!text) return 'Not set';
  const [year, month, day] = text.slice(0, 10).split('-');
  return `${Number(day)} ${MONTHS[month - 1]} ${year}`;
}
export const monthLabel = (text) => `${MONTHS[text.slice(5, 7) - 1]} ${text.slice(0, 4)}`;

const BADGES = {
  // payment
  paid: ['good', '✓', 'Paid'], failed: ['bad', '✕', 'Failed'],
  // verification ("pending" is shared with payment)
  pending: ['warn', '◷', 'Pending'], verified: ['good', '✓', 'Verified'], rejected: ['bad', '✕', 'Rejected'],
  // projects
  planned: ['neutral', '○', 'Planned'], active: ['good', '●', 'Active'], on_hold: ['warn', '‖', 'On hold'], completed: ['neutral', '✓', 'Completed'],
  // budget alerts
  warning: ['warn', '⚠', '80% reached'], fully_utilized: ['bad', '●', 'Fully utilized'], exceeded: ['bad', '▲', 'Budget exceeded'],
  // feedback
  submitted: ['neutral', '○', 'Submitted'], under_review: ['warn', '◷', 'Under review'], resolved: ['good', '✓', 'Resolved'], dismissed: ['neutral', '✕', 'Dismissed'],
  // vendors
  inactive: ['neutral', '○', 'Inactive'],
};
export function badge(status) {
  const [tone, icon, label] = BADGES[status];
  return `<span class="badge ${tone}"><span aria-hidden="true">${icon}</span>${label}</span>`;
}

export const FEEDBACK_TYPES = { feedback: 'General feedback', suggestion: 'Suggestion', questionable_transaction: 'Questionable transaction' };

// A bar showing how much of a project's budget is used.
export function meter(project) {
  const percent = project.utilization_percent;
  return `<div class="meter">
    <div class="meter-track"><div class="meter-fill ${project.alert?.level ?? ''}" style="width:${Math.min(percent, 100)}%"></div></div>
    <div class="meter-text">${percent}% used</div></div>`;
}

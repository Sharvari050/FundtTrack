import { api } from '../api.js';
import { startPage } from '../layout.js';
import { esc, date, badge, FEEDBACK_TYPES } from '../format.js';
import { $, formFields, handleForm, openDialog } from '../ui.js';

const { user } = await startPage();
const reported = new URLSearchParams(location.search).get('transaction') ?? '';

$('#fields').innerHTML = formFields([
  { name: 'type', label: 'What is this about?', type: 'select', required: true, full: true, options: Object.entries(FEEDBACK_TYPES), value: reported ? 'questionable_transaction' : '' },
  { name: 'transaction_code', label: 'Transaction ID', value: reported, required: true, full: true, hint: 'Shown on the Transactions page, such as TXN-2026-00001', attrs: 'maxlength="40"' },
  { name: 'subject', label: 'Subject', required: true, full: true, attrs: 'minlength="3" maxlength="150"' },
  { name: 'message', label: 'Message', type: 'textarea', required: true, full: true, attrs: 'minlength="10" maxlength="2000"' },
  { name: 'name', label: 'Your name', value: user?.full_name, attrs: 'maxlength="100" autocomplete="name"' },
  { name: 'email', label: 'Your email', type: 'email', value: user?.email, hint: 'Only administrators can see this', attrs: 'maxlength="150" autocomplete="email"' },
]);

// The transaction ID is only needed when reporting a transaction.
const type = $('#f-type');
function toggleTransaction() {
  const needed = type.value === 'questionable_transaction';
  $('[data-field="transaction_code"]').hidden = !needed;
  $('#f-transaction_code').disabled = !needed;
}
type.addEventListener('change', toggleTransaction);
toggleTransaction();

handleForm($('#feedback-form'), async (values) => {
  const { reference_code: code } = await api.post('/feedback', values);
  $('#feedback-form').reset();
  toggleTransaction();
  openDialog({
    title: 'Thank you, your message was sent',
    body: `<p>Save this reference code. You need it to check the status later.</p><p class="reference">${esc(code)}</p>
      <div class="form-actions"><button class="btn btn-primary" data-close>Done</button></div>`,
  });
  $('#code').value = code;
  showMine();
});

const item = (f) => `<div class="feedback-item">${badge(f.status)}
  <h3>${esc(f.subject)}</h3><span class="sub">${FEEDBACK_TYPES[f.type]}, sent ${date(f.created_at)}, ${esc(f.reference_code)}</span>
  ${f.admin_response ? `<div class="reply"><strong>Reply:</strong> ${esc(f.admin_response)}</div>` : ''}</div>`;

$('#status-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const box = $('#status-result');
  try {
    box.innerHTML = item(await api.get(`/feedback/status/${encodeURIComponent($('#code').value.trim())}`));
  } catch (error) {
    box.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
  }
});

async function showMine() {
  if (!user) return;
  const mine = await api.get('/feedback/mine').catch(() => []);
  $('#mine').hidden = false;
  $('#mine-list').innerHTML = mine.map(item).join('') || '<p class="empty">You have not sent any feedback yet.</p>';
}
showMine();

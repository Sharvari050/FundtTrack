import { api } from '../api.js';
import { startPage } from '../layout.js';
import { $, formFields, handleForm } from '../ui.js';

const { user } = await startPage();

// Only go to our own pages after login, never to an address from outside.
const wanted = new URLSearchParams(location.search).get('next') ?? '';
const next = /^[a-z-]+\.html$/.test(wanted) ? wanted : 'index.html';
if (user) location.replace(next === 'login.html' ? 'index.html' : next);

$('#login-fields').innerHTML = formFields([
  { name: 'email', label: 'Email', type: 'email', required: true, full: true, attrs: 'autocomplete="username"' },
  { name: 'password', label: 'Password', type: 'password', required: true, full: true, attrs: 'autocomplete="current-password"' },
]);
// Different ids, because both forms are on the same page.
$('#register-fields').innerHTML = formFields([
  { name: 'full_name', label: 'Full name', required: true, full: true, attrs: 'autocomplete="name" maxlength="100"' },
  { name: 'email', label: 'Email', type: 'email', required: true, full: true, attrs: 'autocomplete="username"' },
  { name: 'password', label: 'Password', type: 'password', required: true, full: true, hint: 'At least 10 characters', attrs: 'autocomplete="new-password" minlength="10"' },
]).replaceAll('"f-', '"r-').replaceAll('"e-', '"re-');

handleForm($('#login-form'), async (values) => { await api.post('/auth/login', values); location.href = next; });
handleForm($('#register-form'), async (values) => { await api.post('/auth/register', values); location.href = 'index.html'; });

document.querySelectorAll('[role="tab"]').forEach((tab) => tab.addEventListener('click', () => {
  document.querySelectorAll('[role="tab"]').forEach((other) => {
    other.setAttribute('aria-selected', other === tab);
    $(`#${other.getAttribute('aria-controls')}`).hidden = other !== tab;
  });
}));

import { api } from '../api.js';
import { startPage } from '../layout.js';
import { esc, money, badge, meter } from '../format.js';
import { $ } from '../ui.js';

await startPage();
try {
  const projects = await api.get('/dashboard/alerts');
  $('#list').innerHTML = projects.map((p) => `
    <div class="alert-item">
      <div>${badge(p.alert.level)}
        <h2><a href="projects.html?id=${p.id}">${esc(p.name)}</a></h2>
        <p class="muted">${esc(p.department_name)}. ${esc(p.alert.message)}</p></div>
      ${meter(p)}
      <div class="num">${money(p.utilized_amount)}<span class="sub">of ${money(p.approved_budget)}</span></div>
    </div>`).join('') || '<p class="empty">No project has reached 80% of its budget.</p>';
} catch (error) {
  $('#list').innerHTML = `<p class="empty">${esc(error.message)}</p>`;
}

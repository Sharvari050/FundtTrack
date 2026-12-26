// Reusable interface parts: tables, dialogs, forms and short messages.
import { esc } from './format.js';

export const $ = (selector, parent = document) => parent.querySelector(selector);

// Draws a table. columns: [{ title, cell: (row) => html, numeric }]
// cell() returns HTML, so it must use esc() for database text.
export function table(columns, rows, emptyText = 'Nothing to show yet.') {
  if (!rows.length) return `<p class="empty">${esc(emptyText)}</p>`;
  const cls = (c) => (c.numeric ? ' class="num"' : '');
  return `<div class="table-wrap"><table>
    <thead><tr>${columns.map((c) => `<th scope="col"${cls(c)}>${c.title}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${columns.map((c) => `<td${cls(c)}>${c.cell(row)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

// The browser draws whatever opened last on top. Re-opening the message box
// keeps messages visible above a dialog that opened after them.
function raiseToasts() {
  const box = $('.toasts');
  if (!box) return;
  if (box.matches(':popover-open')) box.hidePopover();
  box.showPopover();
}

export function toast(message, tone = '') {
  let box = $('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    box.popover = 'manual';
    document.body.append(box);
  }
  raiseToasts();
  const item = document.createElement('div');
  item.className = `toast ${tone}`;
  item.textContent = message;
  box.append(item);
  setTimeout(() => { item.remove(); if (!box.children.length) box.hidePopover(); }, 6000);
}

// Opens a dialog. kind: 'modal' (centred window) or 'drawer' (side panel).
// The browser's own <dialog> handles Escape and keeps the keyboard focus inside.
export function openDialog({ title, subtitle = '', body, kind = 'modal', onClose }) {
  const dialog = document.createElement('dialog');
  dialog.className = kind;
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `
    <div class="dialog-head">
      <div><h2>${esc(title)}</h2>${subtitle ? `<p class="muted small">${subtitle}</p>` : ''}</div>
      <button class="icon-button" type="button" data-close aria-label="Close">
        <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div>
    <div class="dialog-body">${body}</div>`;
  document.body.append(dialog);
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) dialog.close();
    // A click on the dark area outside closes details, but never a half-filled form.
    if (event.target === dialog && kind === 'drawer') dialog.close();
  });
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
  dialog.showModal();
  if ($('.toast')) raiseToasts();
  return dialog;
}

export function confirmAction({ title, message, action }) {
  return new Promise((resolve) => {
    let confirmed = false;
    const dialog = openDialog({
      title,
      body: `<p>${esc(message)}</p><div class="form-actions">
        <button class="btn" type="button" data-close>Cancel</button>
        <button class="btn btn-danger" type="button" id="confirm">${esc(action)}</button></div>`,
      onClose: () => resolve(confirmed),
    });
    $('#confirm', dialog).addEventListener('click', () => { confirmed = true; dialog.close(); });
  });
}

const optionList = (options, selected) => options
  .map(([value, label]) => `<option value="${esc(value)}" ${String(value) === String(selected ?? '') ? 'selected' : ''}>${esc(label)}</option>`).join('');

// Fills a <select> that already has a first "All ..." option.
export function addOptions(select, options, selected) {
  select.insertAdjacentHTML('beforeend', optionList(options, selected));
}

// Builds form fields from a list:
//   { name, label, type, value, required, options, hint, full, attrs }
export function formFields(fields) {
  return `<div class="form-grid">${fields.map((f) => {
    const common = `id="f-${f.name}" name="${f.name}" ${f.required ? 'required' : ''} ${f.attrs ?? ''} aria-describedby="e-${f.name}"`;
    let control;
    if (f.type === 'select') control = `<select ${common}>${f.required ? '<option value="">Choose…</option>' : ''}${optionList(f.options, f.value)}</select>`;
    else if (f.type === 'textarea') control = `<textarea ${common}>${esc(f.value)}</textarea>`;
    else control = `<input type="${f.type || 'text'}" ${common} value="${esc(f.value)}">`;
    return `<div class="field ${f.full ? 'full' : ''}" data-field="${f.name}">
      <label for="f-${f.name}">${esc(f.label)}${f.required ? '' : ' <span class="muted">(optional)</span>'}</label>
      ${control}
      ${f.hint ? `<p class="hint">${esc(f.hint)}</p>` : ''}
      <p class="error" id="e-${f.name}" hidden></p></div>`;
  }).join('')}</div>`;
}

// Sends a form, shows a problem next to each field, and stops double clicks.
export function handleForm(form, save) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('[type="submit"]', form);
    const general = $('.form-error', form);
    general.textContent = '';
    form.querySelectorAll('.error').forEach((e) => { e.hidden = true; });
    form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    button.disabled = true;
    try {
      await save(Object.fromEntries(new FormData(form)));
    } catch (error) {
      const shown = Object.entries(error.fields ?? {}).filter(([name, problem]) => {
        const field = $(`[data-field="${name}"]`, form);
        if (!field) return false;
        const text = $('.error', field);
        const label = $('label', field).firstChild.textContent.trim();
        text.textContent = `${label} ${problem}.`;
        text.hidden = false;
        $('input, select, textarea', field).setAttribute('aria-invalid', 'true');
        return true;
      });
      if (shown.length) $('[aria-invalid]', form).focus();
      else general.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

// A dialog that contains a form. save(values) sends the data to the API.
export function openForm({ title, fields, submitLabel, save }) {
  const dialog = openDialog({
    title,
    body: `<form>${formFields(fields)}<div class="form-error" role="alert"></div>
      <div class="form-actions"><button class="btn" type="button" data-close>Cancel</button>
      <button class="btn btn-primary" type="submit">${esc(submitLabel)}</button></div></form>`,
  });
  handleForm($('form', dialog), async (values) => {
    await save(values);
    dialog.close();
  });
  return dialog;
}

// Side panel with the details of one record. The id is kept in the address
// (?id=3), so the panel can be shared as a link and other pages can open it.
export function detailPanel(load) {
  let current = null;
  async function open(id) {
    current?.close();
    const url = new URL(location.href);
    url.searchParams.set('id', id);
    history.replaceState(null, '', url);
    try {
      const { title, subtitle, body, onReady } = await load(id);
      const dialog = openDialog({
        title, subtitle, body, kind: 'drawer',
        onClose: () => {
          if (current === dialog) current = null;
          const address = new URL(location.href);
          if (address.searchParams.get('id') === String(id)) {
            address.searchParams.delete('id');
            history.replaceState(null, '', address);
          }
        },
      });
      current = dialog;
      onReady?.(dialog);
    } catch (error) {
      toast(error.message, 'bad');
    }
  }
  // Any element with data-open="ID" opens the panel.
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-open]');
    if (trigger) open(trigger.dataset.open);
  });
  const id = new URLSearchParams(location.search).get('id');
  if (id) open(id);
  return { open, close: () => current?.close() };
}

// Waits until typing pauses, so that searching does not send a request per key.
export function debounce(action, wait = 250) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => action(...args), wait); };
}

// Connects a filter form to a list: reload(values) runs on every change.
export function watchFilters(form, reload) {
  const read = () => Object.fromEntries(new FormData(form));
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', debounce(() => reload(read())));
  form.addEventListener('reset', () => setTimeout(() => reload(read())));
  return read;
}

// Runs a loader so that a slow old reply can never replace a newer one,
// and shows a message in the box if loading fails.
export function latestOnly(box, load) {
  let counter = 0;
  return async (...args) => {
    counter += 1;
    const mine = counter;
    try {
      const html = await load(...args);
      if (mine === counter) box.innerHTML = html;
    } catch (error) {
      if (mine === counter) box.innerHTML = `<p class="empty">${esc(error.message)}</p>`;
    }
  };
}

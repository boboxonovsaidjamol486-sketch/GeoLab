import { h } from '../utils/dom.js';
import { mapAuthError } from '../utils/auth-errors.js';

export function Field({ label, name, type = 'text', autocomplete, hint, value = '' }) {
  const id = `f-${name}`;
  const err = h('p', { class: 'field-error', id: `${id}-err`, role: 'alert' });
  const input = h('input', { class: 'input', id, name, type, autocomplete, value, required: true, 'aria-describedby': `${id}-err` });
  const el = h('div', { class: 'field' }, h('label', { for: id }, label), input, hint && h('p', { class: 't-muted' }, hint), err);
  return { el, input, setError(m) { err.textContent = m || ''; input.toggleAttribute('aria-invalid', !!m); } };
}

// fields: [{label,name,type,autocomplete,hint,value,validate(v, values)}]
// onSubmit(values) => { message? } yoki xato tashlaydi (xato mapAuthError orqali ko'rsatiladi)
export function Form({ fields, submitLabel, onSubmit }) {
  const refs = fields.map((f) => ({ f, ...Field(f) }));
  const msg = h('div', { class: 'form-msg' });
  const btn = h('button', { class: 'btn', type: 'submit' }, submitLabel);
  const handle = async (e) => {
    e.preventDefault();
    msg.replaceChildren();
    const values = {};
    let first = null;
    for (const r of refs) {
      values[r.f.name] = r.input.value;
      const error = r.f.validate?.(r.input.value, values) ?? null;
      r.setError(error);
      if (error && !first) first = r.input;
    }
    if (first) { first.focus(); return; }
    btn.disabled = true; btn.textContent = 'Yuborilmoqda\u2026';
    try {
      const res = await onSubmit(values);
      if (res?.message) msg.replaceChildren(h('div', { class: 'alert alert-ok', role: 'status' }, res.message));
    } catch (err) {
      console.error(err);
      msg.replaceChildren(h('div', { class: 'alert alert-bad', role: 'alert' }, mapAuthError(err)));
    } finally { btn.disabled = false; btn.textContent = submitLabel; }
  };
  return h('form', { class: 'form', novalidate: true, onsubmit: handle }, ...refs.map((r) => r.el), btn, msg);
}

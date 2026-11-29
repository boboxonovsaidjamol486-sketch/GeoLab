// Test ishlash sahifasi (#/attempt/<id>).
// Muhim: bu yerda hech narsa "tekshirilmaydi": javoblar serverga saqlanadi, baholashni server qiladi.
import { h } from '../utils/dom.js';
import { asyncView } from '../utils/async-view.js';
import { renderQuestion } from '../modules/question-engine/renderers.js';
import { createAttemptState } from '../modules/test-engine/attempt-state.js';
import { createSync } from '../modules/test-engine/sync.js';
import { remainingMs, formatClock } from '../modules/test-engine/timer.js';
import { isUuid } from '../modules/route-match.js';
import { attemptsApi } from '../services/attempts.js';
import { mapGeoError } from '../utils/geo-errors.js';
import { NotFoundPage } from './section.js';

const memoryStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
function safeStorage() { try { return globalThis.localStorage ?? memoryStorage(); } catch { return memoryStorage(); } }

export const defaultDeps = () => ({
  api: attemptsApi, storage: safeStorage(), win: globalThis, now: () => Date.now(),
  navigate: (hash) => { location.hash = hash; },
  setTimer: (f, ms) => setTimeout(f, ms), clearTimer: (t) => clearTimeout(t),
  tick: (f) => setInterval(f, 1000), untick: (t) => clearInterval(t),
});

const SAVE_TEXT = {
  saving: 'Saqlanmoqda\u2026', saved: 'Barcha javoblar saqlandi.', pending: 'Saqlanmagan o\u2018zgarishlar bor\u2026',
  offline: 'Internet yo\u2018q. Javoblaringiz qurilmada saqlangan, ulanish tiklanganda yuboriladi.', closed: 'Urinish yopilgan.',
};

export function AttemptPage(path, params, deps = defaultDeps()) {
  const id = params?.id;
  if (!isUuid(id)) return NotFoundPage();
  return h('div', { class: 'page' }, asyncView(() => deps.api.getAttempt(id), (data) => {
    if (data.attempt.status !== 'in_progress') {          // yopilgan urinish: natijaga
      deps.navigate(`#/attempt/${id}/result`);
      return h('p', { class: 't-muted' }, 'Natijaga o\u2018tilmoqda\u2026');
    }
    return Runner(data, deps);
  }));
}

function Runner(data, deps) {
  const id = data.attempt.id;
  const total = data.questions.length;
  const state = createAttemptState({ questions: data.questions, answers: data.answers });
  let locked = false, submitting = false, finished = false, warned5 = false, warned1 = false, tickHandle = null;

  const statusEl = h('p', { class: 't-muted', role: 'status', 'aria-live': 'polite' });
  const liveEl = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'assertive' });
  const errorEl = h('div', { 'aria-live': 'assertive' });
  const timerEl = h('span', { class: 'timer', role: 'timer' });
  const progressEl = h('p', { class: 't-muted' });
  const navEl = h('nav', { class: 'qnav', 'aria-label': 'Savollar ro\u2018yxati' });
  const qBox = h('div', { class: 'card q-card', tabindex: '-1' });
  const confirmEl = h('div', { class: 'card confirm', role: 'group', 'aria-label': 'Topshirishni tasdiqlash', hidden: true });

  const sync = createSync({
    save: (items) => deps.api.saveAnswers(id, items), storage: deps.storage, key: `geo:attempt:${id}:pending`,
    setTimer: deps.setTimer, clearTimer: deps.clearTimer,
    onStatus: (s) => { statusEl.textContent = SAVE_TEXT[s] ?? ''; if (s === 'closed') leave(); },
  });
  for (const it of sync.load()) state.applyItem(it);    // sahifa yangilangandan keyin qurilmadagi javoblarni tiklash

  const prevBtn = h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go(state.index - 1) }, 'Oldingi');
  const nextBtn = h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go(state.index + 1) }, 'Keyingi');
  const flagBtn = h('button', { class: 'btn btn-ghost', type: 'button', 'aria-pressed': 'false', onclick: () => {
    const q = state.current(); state.toggleFlag(q.id); sync.push(state.itemFor(q.id)); refresh();
  } }, 'Belgilash');
  const submitBtn = h('button', { class: 'btn', type: 'button', onclick: openConfirm }, 'Topshirish');
  const controls = h('div', { class: 'row controls' }, prevBtn, nextBtn, flagBtn, submitBtn);

  function go(i) { state.goTo(i); renderCurrent(); refresh(); qBox.focus({ preventScroll: true }); }

  function renderCurrent() {
    const q = state.current();
    const r = renderQuestion(q, {
      value: state.responseOf(q.id), disabled: locked,
      onChange: (resp) => { state.setResponse(q.id, resp); sync.push(state.itemFor(q.id)); refresh(); },
    });
    qBox.replaceChildren(h('p', { class: 't-muted' }, `Savol ${state.index + 1} / ${total} \u00b7 ${q.points} ball`), r.el);
  }

  function refresh() {
    const q = state.current();
    progressEl.textContent = `${state.answeredCount()} / ${total} savolga javob berilgan` + (state.flaggedCount() ? ` \u00b7 ${state.flaggedCount()} ta belgilangan` : '');
    prevBtn.disabled = locked || !state.hasPrev();
    nextBtn.disabled = locked || !state.hasNext();
    flagBtn.disabled = submitBtn.disabled = locked;
    const on = state.isFlagged(q.id);
    flagBtn.setAttribute('aria-pressed', String(on));
    flagBtn.textContent = on ? 'Belgini olib tashlash' : 'Belgilash';
    navEl.replaceChildren(...state.statusList().map((s) => h('button', {
      type: 'button', class: `qn${s.answered ? ' answered' : ''}${s.flagged ? ' flagged' : ''}`, disabled: locked,
      ...(s.current ? { 'aria-current': 'step' } : {}),
      'aria-label': `Savol ${s.number}: ${s.answered ? 'javob berilgan' : 'javobsiz'}${s.flagged ? ', belgilangan' : ''}`,
      onclick: () => go(s.number - 1),
    }, String(s.number))));
  }

  function openConfirm() {
    const un = state.unansweredCount(), fl = state.flaggedCount();
    confirmEl.replaceChildren(
      h('p', { class: 't-title' }, 'Testni topshirasizmi?'),
      h('p', { class: 't-muted' }, `Javob berilmagan savollar: ${un}.` + (fl ? ` Belgilangan savollar: ${fl}.` : '') + ' Topshirgandan keyin javoblarni o\u2018zgartirib bo\u2018lmaydi.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => { confirmEl.hidden = true; doSubmit(false); } }, 'Ha, topshirish'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => { confirmEl.hidden = true; } }, 'Qaytish')));
    confirmEl.hidden = false;
    confirmEl.querySelector('button').focus();
  }

  const showError = (err, extra = '') => {
    errorEl.replaceChildren(h('div', { class: 'alert alert-bad', role: 'alert' }, `${mapGeoError(err)} ${extra}`.trim()));
  };

  async function doSubmit(auto) {
    if (submitting || finished) return;
    submitting = true; locked = true; errorEl.replaceChildren();
    renderCurrent(); refresh();
    statusEl.textContent = auto ? 'Vaqt tugadi. Topshirilmoqda\u2026' : 'Topshirilmoqda\u2026';
    try {
      await sync.flush();
      const items = state.allItems();
      if (items.length > 200 && sync.hasPending()) throw new Error('network');   // 200 dan ortiq bo'lsa avval hammasi serverda bo'lishi kerak
      await deps.api.submitAttempt(id, items.length <= 200 ? items : null);
      sync.clear(); leave();
    } catch (err) {
      console.error(err);
      showError(err, 'Javoblaringiz qurilmada saqlangan.');
      submitting = false;
      if (auto) deps.setTimer(() => doSubmit(true), 5000);          // vaqt tugagan: topshirilguncha qayta urinamiz
      else { locked = false; renderCurrent(); refresh(); statusEl.textContent = ''; }
    }
  }

  const deadline = data.attempt.deadline_at ? Date.parse(data.attempt.deadline_at) : null;
  const offset = Date.parse(data.attempt.server_now) - deps.now();   // server soati bilan farq (bir marta o'lchanadi)

  function updateTimer() {
    if (deadline == null) { timerEl.textContent = 'Vaqt cheklanmagan'; return; }
    const left = remainingMs(deadline, offset, deps.now());
    timerEl.textContent = formatClock(left);
    if (left <= 60_000 && !warned1) { warned1 = true; liveEl.textContent = 'Vaqt tugashiga 1 daqiqa qoldi.'; }
    else if (left <= 300_000 && left > 60_000 && !warned5) { warned5 = true; liveEl.textContent = 'Vaqt tugashiga 5 daqiqa qoldi.'; }
    if (left <= 0 && !submitting && !finished) doSubmit(true);
  }

  const beforeUnload = (e) => { if (sync.hasPending()) { e.preventDefault(); e.returnValue = ''; } };
  const onOnline = () => sync.flush();
  deps.win.addEventListener?.('beforeunload', beforeUnload);
  deps.win.addEventListener?.('online', onOnline);

  function cleanup() {
    if (finished) return; finished = true;
    deps.untick(tickHandle);
    deps.win.removeEventListener?.('beforeunload', beforeUnload);
    deps.win.removeEventListener?.('online', onOnline);
  }
  function leave() { cleanup(); sync.destroy(); deps.navigate(`#/attempt/${id}/result`); }

  const root = h('div', { class: 'attempt stack' },
    h('div', { class: 'attempt-head' }, h('h1', { class: 't-title' }, data.test.title), timerEl),
    progressEl, statusEl, liveEl, errorEl, navEl, qBox, controls, confirmEl);

  renderCurrent(); refresh(); updateTimer();
  tickHandle = deps.tick(() => {
    if (!root.isConnected) { sync.flush(); sync.destroy(); cleanup(); return; }   // boshqa sahifaga o'tilgan: yuborilmaganini yuborib, to'xtaymiz
    updateTimer();
  });
  return root;
}

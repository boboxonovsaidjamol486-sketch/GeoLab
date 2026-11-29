// Javoblarni xavfsiz saqlash navbati. Maqsad: sahifa yangilansa yoki internet uzilsa javob YO'QOLMASIN.
//
// Qanday ishlaydi:
//  1) Har bir o'zgarish darhol qurilma xotirasiga (storage) yoziladi, so'ng qisqa kechikish bilan serverga yuboriladi.
//  2) Yuborish muvaffaqiyatsiz bo'lsa navbatda qoladi va kutish vaqtini oshirib (1s, 2s, 4s ... 30s) qayta uriniladi.
//  3) Yuborish paytida o'sha savol yana o'zgargan bo'lsa, u navbatdan o'chirilmaydi (versiya tekshiruvi).
//  4) Sahifa qayta ochilsa load() qurilmadagi yuborilmagan o'zgarishlarni tiklaydi.
export function createSync({
  save, storage, key, delay = 800, maxBackoff = 30000,
  setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (t) => clearTimeout(t),
  onStatus = () => {},
}) {
  const pending = new Map();   // savol_id -> { item, v }
  let version = 0, timer = null, flushing = false, failures = 0, destroyed = false;

  const persist = () => {
    try {
      if (pending.size) storage.setItem(key, JSON.stringify([...pending.values()].map((p) => p.item)));
      else storage.removeItem(key);
    } catch { /* xotira to'lgan yoki yopiq: server orqali saqlash davom etadi */ }
  };
  const schedule = (ms) => {
    if (destroyed) return;
    clearTimer(timer);
    timer = setTimer(() => { timer = null; flush(); }, ms);
  };

  async function flush() {
    if (flushing || destroyed || pending.size === 0) return;
    flushing = true;
    const batch = [...pending.entries()].map(([id, p]) => ({ id, v: p.v, item: p.item }));
    onStatus('saving');
    try {
      const res = await save(batch.map((b) => b.item));
      failures = 0;
      if (res?.closed) {                      // urinish yopilgan (vaqt tugagan yoki topshirilgan)
        pending.clear(); persist(); onStatus('closed'); return;
      }
      for (const b of batch) if (pending.get(b.id)?.v === b.v) pending.delete(b.id);
      persist();
      onStatus(pending.size ? 'pending' : 'saved');
      if (pending.size) schedule(delay);
    } catch {
      failures += 1;
      onStatus('offline');
      schedule(Math.min(maxBackoff, 1000 * 2 ** (failures - 1)));
    } finally {
      flushing = false;
    }
  }

  return {
    // Qurilmadagi yuborilmagan o'zgarishlarni tiklaydi va qaytaradi (sahifa yangilangandan keyin).
    load() {
      let items = [];
      try { items = JSON.parse(storage.getItem(key) ?? '[]'); } catch { items = []; }
      if (!Array.isArray(items)) items = [];
      items = items.filter((i) => i && typeof i.question_id === 'string');
      for (const item of items) pending.set(item.question_id, { item, v: ++version });
      if (items.length) schedule(0);
      return items;
    },
    push(item) {
      pending.set(item.question_id, { item, v: ++version });
      persist(); onStatus('pending'); schedule(delay);
    },
    flush,
    hasPending: () => pending.size > 0,
    pendingCount: () => pending.size,
    clear() { pending.clear(); try { storage.removeItem(key); } catch { /* e'tiborsiz */ } },
    destroy() { destroyed = true; clearTimer(timer); },
  };
}

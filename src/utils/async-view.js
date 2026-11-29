import { h } from './dom.js';

// Yuklanish -> muvaffaqiyat yoki xato(+qayta urinish) holatlarini bir joyda boshqaradi.
export function asyncView(load, render) {
  const box = h('div', { class: 'stack' });
  const run = async () => {
    box.replaceChildren(h('div', { class: 'skeleton', role: 'status', 'aria-label': 'Yuklanmoqda' }));
    try {
      box.replaceChildren(...[].concat(render(await load())).flat(Infinity).filter((x) => x != null && x !== false && x !== true));
    } catch (err) {
      console.error(err);
      box.replaceChildren(
        h('div', { class: 'alert alert-bad', role: 'alert' }, 'Ma\u2018lumotlarni yuklab bo\u2018lmadi. Internetni tekshirib, qayta urining.'),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: run }, 'Qayta urinish'));
    }
  };
  run();
  return box;
}

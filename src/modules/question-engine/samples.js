// FAQAT dizayn va format namunasi: bu haqiqiy savollar emas va bazaga yozilmaydi.
const o = (id, position, body, side = null) => ({ id, position, body, side });
const base = (type, body, extra = {}) => ({ id: `sample-${type}`, type, body, points: 1, ...extra });

export const SAMPLE_QUESTIONS = [
  base('single_choice', 'NAMUNA: bitta to\u2018g\u2018ri javobli savol.', { options: [o('a', 0, 'Variant A'), o('b', 1, 'Variant B'), o('c', 2, 'Variant C')] }),
  base('multiple_choice', 'NAMUNA: bir nechta to\u2018g\u2018ri javobli savol.', { options: [o('a', 0, 'Variant A'), o('b', 1, 'Variant B'), o('c', 2, 'Variant C')] }),
  base('true_false', 'NAMUNA: fikr to\u2018g\u2018ri yoki noto\u2018g\u2018ri.', { options: [o('t', 0, 'To\u2018g\u2018ri'), o('f', 1, 'Noto\u2018g\u2018ri')] }),
  base('short_answer', 'NAMUNA: qisqa yozma javob.'),
  base('numerical', 'NAMUNA: sonli javob.'),
  base('long_answer', 'NAMUNA: batafsil yozma javob.'),
  base('matching', 'NAMUNA: moslashtiring.', { options: [o('l1', 0, 'Chap 1', 'left'), o('l2', 1, 'Chap 2', 'left'), o('r1', 0, 'O\u2018ng A', 'right'), o('r2', 1, 'O\u2018ng B', 'right')] }),
];

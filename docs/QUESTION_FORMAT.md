# Savol JSON formati (Phase 5)

Bu format ham sizning tashqi AI'ingiz uchun, ham import tizimi (Phase 8) uchun yagona standart. Tekshiruv kodi: `src/modules/question-engine/schema.js`. To'liq namuna: `data/questions/examples/format-example.json` (8 turning hammasi, testdan o'tadi).

## Fayl
```json
{ "version": 1, "section": "grade-8", "questions": [ ... ] }
```
- `section`: `grade-8`, `grade-9`, `grade-10` yoki `national`. **Bitta fayl = bitta bo'lim** (bo'limlar aralashmasligi uchun).
- Bitta faylda 500 tagacha savol.

## Hamma savolda umumiy maydonlar
| Maydon | Majburiy | Izoh |
|---|---|---|
| `type` | ha | `single_choice`, `multiple_choice`, `true_false`, `short_answer`, `numerical`, `long_answer`, `image`, `matching` |
| `body` | ha | savol matni (5000 belgigacha) |
| `topic` | yo'q | mavzu slug'i (`litosfera`). Mavzu bazada bo'lishi kerak |
| `difficulty` | yo'q | `easy` / `medium` / `hard` (default `medium`) |
| `points` | yo'q | ball, 0 dan katta (default 1) |
| `explanation` | yo'q | tushuntirish (faqat test tugagach ko'rsatiladi) |
| `source` | yo'q | manba (kitob, imtihon sanasi) |
| `media` | rasmli savolda ha | `{"url": "...", "alt": "rasm tavsifi"}`; `alt` majburiy (ko'rmaydigan foydalanuvchilar uchun) |

Noma'lum yoki xato yozilgan maydon (`corect`) **rad etiladi**: jim e'tiborsiz qoldirilmaydi.

## Turlar
Variant indekslari **0 dan** boshlanadi.

| Tur | Maydonlar | Misol |
|---|---|---|
| `single_choice`, `image` | `options` (2..10), `correct` (indeks) | `"options": ["A","B","C"], "correct": 1` |
| `multiple_choice` | `options`, `correct` (indekslar massivi) | `"correct": [0, 2]` |
| `true_false` | `correct`: `true`/`false` (`options` ixtiyoriy) | `"correct": true` |
| `short_answer` | `accepted` (qabul qilinadigan javoblar), `case_sensitive` (ixtiyoriy) | `"accepted": ["Toshkent", "Tashkent"]` |
| `numerical` | `value`, `tolerance` (ixtiyoriy) | `"value": 12.5, "tolerance": 0.1` |
| `matching` | `left`, `right`, `pairs` (`[chap, o'ng]` indekslari; har bir chap bir marta) | `"pairs": [[0,1],[1,0]]` |
| `long_answer` | `rubric` (ixtiyoriy) | avtomatik baholanmaydi |

## Baholash qoidalari (server tomonida)
- To'liq to'g'ri bo'lsa to'liq ball, aks holda 0 (qisman ball yo'q).
- `multiple_choice`: variantlar tartibi va takrori ahamiyatsiz; ortiqcha yoki yetishmayotgan variant = noto'g'ri.
- `short_answer`: registr, ortiqcha bo'shliq va apostrof variantlari (`o'`, `oʻ`, `o‘`, `o’`) farq qilmaydi (`case_sensitive: true` bo'lmasa).
- `numerical`: `12,5` va `12.5` bir xil; `tolerance` ichidagi farq qabul qilinadi.
- `long_answer`: "baholanishi kutilmoqda" deb belgilanadi, natijada alohida ko'rsatiladi.

## Takroriy savol
Xesh: tur + matn + variantlar (tartibdan, registrdan va bo'shliqdan mustaqil). Ball va tushuntirish xeshga kirmaydi. Bir faylda ham, bazada ham dublikat topiladi (bazada `unique (section_id, content_hash)`).

## Tashqi AI uchun ko'rsatma (nusxa ko'chiring)
> Quyidagi savollarni JSON formatga keltir. Faqat JSON qaytar, izoh va ```blok``` yozma. Fayl shakli: `{"version":1,"section":"<slug>","questions":[...]}`. Har bir savolda `type`, `body`, to'g'ri javob (turga qarab `correct` / `accepted` / `value` / `pairs`), imkon bo'lsa `explanation`, `topic`, `difficulty`. Indekslar 0 dan boshlanadi. Rasm yoki xaritaga tayangan savolda `media.alt` ga rasm nima ko'rsatayotganini yoz. **Javobi manbada ko'rsatilmagan savolga javob to'qima**: uni `"needs_answer": true` deb ajratib, alohida ro'yxatda qaytar. Format namunasi: `format-example.json`.

## Import (Phase 8)
Faylni yuklash, preview, tasdiqlash va bazaga yozish: `docs/IMPORT.md`. `"needs_answer": true` bilan belgilangan savol (javobi manbada yo'q) import qilinmaydi: u "Javobsiz" holatida ko'rsatiladi, siz javobni kiritib belgini olib tashlaysiz. Mavzu (`topic`) tanlangan bo'limning `topics` jadvalida bo'lishi shart, aks holda savol rad etiladi.

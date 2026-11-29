// Matnni solishtirish uchun normallashtirish. SQL dagi public.normalize_answer_text bilan bir xil qoida:
// kichik harf, apostrof variantlari (ʻ ʼ ‘ ’ ` ´) bitta ' ga, ketma-ket bo'shliqlar bittaga.
export const normalizeText = (s, foldCase = true) => {
  const v = String(s ?? '').replace(/[\u02BB\u02BC\u2018\u2019`\u00B4]/g, "'").replace(/\s+/g, ' ').trim();
  return foldCase ? v.toLowerCase() : v;
};

export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

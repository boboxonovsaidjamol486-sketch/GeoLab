// Raqam va vaqtni ko'rsatish yordamchilari. null/undefined => "—" (soxta 0 ko'rsatilmaydi).
export const EMPTY = '\u2014';
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const formatInt = (v) => (v == null ? EMPTY : new Intl.NumberFormat('uz-UZ').format(v));
export const formatPercent = (v) => (v == null ? EMPTY : `${Math.round(clamp(v, 0, 100))}%`);
export function formatDuration(totalSeconds) {
  if (totalSeconds == null) return EMPTY;
  const m = Math.floor(totalSeconds / 60);
  if (m < 60) return `${m} daq`;
  const hrs = Math.floor(m / 60);
  return `${hrs} soat ${m % 60} daq`;
}

// Vaqtni SERVER soatiga qarab hisoblaydi: foydalanuvchi qurilma soatini o'zgartirsa ham natija o'zgarmaydi.
// offsetMs = serverNow - clientNow (urinish yuklanganda bir marta o'lchanadi).
export const remainingMs = (deadlineMs, offsetMs, nowMs) =>
  deadlineMs == null ? null : Math.max(0, deadlineMs - (nowMs + offsetMs));

const pad = (n) => String(n).padStart(2, '0');
export function formatClock(ms) {
  const s = Math.ceil(ms / 1000);            // 0.4 s qolsa ham "00:01": vaqt tugamaguncha 00:00 ko'rsatilmaydi
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
export const formatSpent = (sec) => {
  const m = Math.floor(sec / 60), s = sec % 60;
  return m ? `${m} daq ${s} s` : `${s} s`;
};

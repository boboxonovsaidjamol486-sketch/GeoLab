// Umumiy HTTP yordamchilari (CORS, JSON javob, autentifikatsiya). Platformadan mustaqil: Node'da ham sinaladi.
export function corsHeaders(env, req) {
  const allowed = (env?.ALLOWED_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean);   // masalan: https://geolab.pages.dev
  const origin = req.headers.get('origin');
  const allow = allowed.length ? (allowed.includes(origin) ? origin : allowed[0]) : '*';
  return {
    'access-control-allow-origin': allow,
    'access-control-allow-headers': 'authorization, apikey, content-type, x-filename, x-client-info',
    'access-control-allow-methods': 'POST, OPTIONS',
    vary: 'origin',
  };
}
export const json = (status, body, cors) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export const fail = (status, code, message, cors, extra = {}) => json(status, { ok: false, error: { code, message, ...extra } }, cors);

// Foydalanuvchini JWT bo'yicha aniqlaydi. deps.getUser(token) -> {id} | null.
// Qaytadi: { user } yoki { response } (401).
export async function authenticate(req, deps, cors) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '');
  if (!m) return { response: fail(401, 'unauthenticated', 'Tizimga kiring.', cors) };
  let user = null;
  try { user = await deps.getUser(m[1]); } catch { /* quyida 401 */ }
  if (!user?.id) return { response: fail(401, 'unauthenticated', 'Sessiya yaroqsiz yoki muddati tugagan. Qayta kiring.', cors) };
  return { user };
}

// Tanani o'qiydi va hajmni HAQIQIY o'qilgan baytlar bo'yicha tekshiradi (Content-Length yolg'on bo'lishi mumkin).
export async function readBody(req, maxBytes) {
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) return { tooLarge: true };
  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.length > maxBytes) return { tooLarge: true };
  return { bytes: buf };
}

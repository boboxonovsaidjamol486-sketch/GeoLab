// Hash router. Ikki doira (scope): 'public' (kirish sahifalari) va 'private' (ilova).
// Kirmagan foydalanuvchi private sahifaga kira olmaydi, kirgan foydalanuvchi esa login sahifasiga.
// Bu faqat qulaylik; haqiqiy himoya serverda (RLS va RPC ichidagi auth.uid() tekshiruvi).
// Andozalar: '/attempt/:id' kabi (route-match.js).
import { matchRoute } from './route-match.js';

const routes = [];
let ctx = null;
export const route = (pattern, render, { isPublic = false } = {}) => routes.push({ pattern, render, isPublic });

function find(path) {
  for (const r of routes) { const params = matchRoute(r.pattern, path); if (params) return { ...r, params }; }
  return null;
}
function go() {
  if (!ctx) return;
  const path = location.hash.slice(1) || ctx.fallback;
  const entry = find(path);
  if (entry && entry.isPublic !== (ctx.scope === 'public')) { location.hash = '#' + ctx.fallback; return; }
  ctx.outlet.replaceChildren(entry ? entry.render(path, entry.params) : ctx.notFound(path));
  document.title = `${ctx.outlet.querySelector('h1')?.textContent ?? 'GeoLab'} \u00b7 GeoLab`;
  ctx.outlet.focus({ preventScroll: true });
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const href = a.getAttribute('href').slice(1);
    a.toggleAttribute('aria-current', path === href || path.startsWith(href + '/'));
  });
}
addEventListener('hashchange', go);
export function startRouter(outlet, notFound, fallback, scope) {
  ctx = { outlet, notFound, fallback, scope };
  go();
}

const KEY = 'geo:theme';
export function initTheme() {
  const system = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  apply(localStorage.getItem(KEY) || system);
}
export function toggleTheme() {
  apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}
function apply(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem(KEY, t);
}

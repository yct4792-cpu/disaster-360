export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const LOCKED = /claude|anthropic/i.test(location.hostname);
const mem = {};
export const store = {
  get(k, d) { try { const v = localStorage.getItem('disaster360.' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('disaster360.' + k, JSON.stringify(v)); } catch (e) {} },
};
let LANG = store.get('lang', 'bi');
export const lang = () => LANG;
export const setLang = l => { LANG = l; store.set('lang', l); };
/* interface words: Chinese, or English in EN mode */
export const T1 = (zh, en) => LANG === 'en' ? en : zh;
/* a name: both in bilingual mode (returns HTML) */
export const NB = ([zh, en]) => LANG === 'zh' ? esc(zh) : LANG === 'en' ? esc(en) : `${esc(zh)} <span class="en">${esc(en)}</span>`;
export const P = ([zh, en]) => LANG === 'en' ? en : zh;
/* a paragraph */
export const DESC = ([zh, en], cls = '') => {
  const one = (t, c) => t.split('\n').map(x => `<p class="${c}">${esc(x)}</p>`).join('');
  return LANG === 'zh' ? one(zh, cls) : LANG === 'en' ? one(en, cls) : one(zh, cls) + one(en, cls + ' enp');
};
let toastT;
export function toast(msg) { $$('.toast').forEach(e => e.remove()); const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), 2200); }
export const vibrate = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

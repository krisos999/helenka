import { load } from './store.js';
import * as M from './views-main.js';
import * as X from './views-more.js';
import { icon, setRender, nav, toast, esc } from './ui.js';

const ROUTES = {
  start: M.startView,
  heute: M.heuteView,
  eintrag: M.eintragView,
  fotos: M.fotosView,
  notizen: M.notizenView,
  verlauf: X.verlaufView,
  mehr: X.mehrView,
  schlaf: X.schlafView,
  medikamente: X.medView,
  meilensteine: X.msView,
  vorrat: X.vorratView,
  uebergabe: X.uebergabeView,
  bericht: X.berichtView,
  einstellungen: X.settingsView,
};
const TABS = [['heute', 'Heute', 'sun'], ['fotos', 'Fotos', 'image'], ['notizen', 'Notizen', 'notiz'], ['verlauf', 'Verlauf', 'chart'], ['mehr', 'Mehr', 'grid']];
const TAB_OF = { heute: 'heute', eintrag: 'heute', fotos: 'fotos', notizen: 'notizen', verlauf: 'verlauf' };

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [name, qs = ''] = h.split('?');
  return { name, q: Object.fromEntries(new URLSearchParams(qs)) };
}

function renderNav(active) {
  const el = document.getElementById('nav');
  if (!active) { el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = `<div class="in">${TABS.map(([k, l, ic]) => `<a href="#/${k}"${k === active ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span></a>`).join('')}</div>`;
}

let token = 0;
let lastHash = '';
async function render() {
  const { name, q } = parse();
  if (!name) { location.replace(sessionStorage.getItem('h-start') ? '#/heute' : '#/start'); return; }
  const my = ++token;
  const view = ROUTES[name] || ROUTES.heute;
  let res;
  try { res = await view(q); } catch (e) {
    console.error(e);
    res = { title: 'Fehler', html: `<div class="content"><div class="empty">Da ist etwas schiefgelaufen: ${esc(e.message)}</div><a class="btn" href="#/heute">Zu Heute</a></div>` };
  }
  if (my !== token) return;
  const app = document.getElementById('app');
  const sameRoute = location.hash === lastHash;
  const y = window.scrollY;
  app.innerHTML = res.html;
  app.classList.toggle('no-nav', !!res.noNav);
  renderNav(res.noNav ? null : (TAB_OF[name] || 'mehr'));
  document.title = res.title ? `${res.title} · Helenka` : 'Helenka';
  try { await res.bind?.(app); } catch (e) { console.error(e); toast('Fehler beim Laden der Seite'); }
  window.scrollTo(0, sameRoute ? y : 0);
  lastHash = location.hash;
}

window.addEventListener('hashchange', (ev) => {
  document.getElementById('overlay').innerHTML = '';
  nav.prev = new URL(ev.oldURL).hash || null;
  nav.cur = location.hash;
  render();
});
setRender(render);

async function main() {
  try { await load(); } catch (e) {
    document.getElementById('app').innerHTML = '<div class="content"><div class="empty">Der Speicher dieses Browsers ist nicht verfügbar. Im privaten Modus kann Helenka keine Daten speichern.</div></div>';
    return;
  }
  nav.cur = location.hash;
  await render();
  // Uhrzeit oben und Schlafdauer aktuell halten, wenn nichts getippt wird.
  setInterval(() => {
    const { name } = parse();
    const active = document.activeElement;
    const typing = active && /INPUT|TEXTAREA|SELECT/.test(active.tagName);
    if ((name === 'heute' || name === 'schlaf') && !typing && !document.getElementById('overlay').innerHTML) render();
  }, 60000);
}
main();

if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('Eine neue Version ist da.', { label: 'Neu laden', fn: () => location.reload() });
  });
}

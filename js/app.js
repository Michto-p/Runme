import { load } from './store.js';
import { icon } from './icons.js';
import { dashboardView } from './views/dashboard.js';
import { docListView, docEditView } from './views/docs.js';
import { clientsView, clientEditView } from './views/clients.js';
import { biblioView, articleEditView, ouvrageEditView } from './views/biblio.js';
import { calculsView } from './views/calculs.js';
import { reglagesView } from './views/reglages.js';
import { printView } from './views/print.js';
import { projetsView, projetView } from './views/projets.js';

export const APP_NAME = 'Volta';

load();

const NAV = [
  ['', 'Accueil', 'home'],
  ['projets', 'Plans', 'plan'],
  ['devis', 'Devis', 'devis'],
  ['factures', 'Factures', 'facture'],
  ['clients', 'Clients', 'clients'],
  ['biblio', 'Biblio', 'biblio'],
  ['calculs', 'Calculs', 'calc'],
  ['reglages', 'Réglages', 'reglages'],
];

const ROUTES = [
  [/^$/, () => dashboardView()],
  [/^projets$/, () => projetsView()],
  [/^projets\/([^/]+)(?:\/(plan|tableau|unifilaire|verif))?$/, (id, tab) => projetView(id, tab)],
  [/^devis$/, () => docListView('devis')],
  [/^devis\/(.+)$/, (id) => docEditView('devis', id)],
  [/^factures$/, () => docListView('factures')],
  [/^factures\/(.+)$/, (id) => docEditView('factures', id)],
  [/^clients$/, () => clientsView()],
  [/^clients\/(.+)$/, (id) => clientEditView(id)],
  [/^biblio(?:\/(articles|ouvrages))?$/, (tab) => biblioView(tab)],
  [/^article\/(.+)$/, (id) => articleEditView(id)],
  [/^ouvrage\/(.+)$/, (id) => ouvrageEditView(id)],
  [/^calculs$/, () => calculsView()],
  [/^reglages$/, () => reglagesView()],
  [/^print\/(devis|factures)\/(.+)$/, (kind, id) => printView(kind, id)],
];

function renderNav(path) {
  const section = path.split('/')[0];
  const active = { article: 'biblio', ouvrage: 'biblio', print: '' }[section] ?? section;
  document.getElementById('nav').innerHTML = `
    <a class="brand" href="#/">${icon('calc')}<span>${APP_NAME}</span></a>
    ${NAV.map(([href, label, ic]) => `
      <a href="#/${href}" class="${active === href ? 'active' : ''}">${icon(ic)}<span>${label}</span></a>`).join('')}`;
}

export function render() {
  const path = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  renderNav(path);
  let view = null;
  for (const [re, fn] of ROUTES) {
    const m = path.match(re);
    if (m) { view = fn(...m.slice(1)); break; }
  }
  if (!view) view = { title: 'Introuvable', html: '<div class="empty">Page introuvable. <a href="#/">Retour à l’accueil</a></div>' };
  document.body.classList.toggle('printing', path.startsWith('print/'));
  document.title = (view.title ? view.title + ' · ' : '') + APP_NAME;
  const main = document.getElementById('view');
  const root = document.createElement('div');
  root.className = 'page';
  root.innerHTML = view.html;
  main.replaceChildren(root);
  view.bind?.(root);
  if (!view.keepScroll) window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

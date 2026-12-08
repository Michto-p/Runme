import { db, saveNow, save, clientName, newDevis } from '../store.js';
import { docTotals } from '../pricing.js';
import { esc, eur, fmtDate, matches, uid, $, $$ } from '../utils.js';
import { icon } from '../icons.js';
import { statutBadge } from './docs.js';

export function clientsView() {
  let q = '';
  const rows = () => db().clients
    .filter((c) => !q || matches(`${clientName(c.id)} ${c.ville} ${c.email} ${c.tel}`, q))
    .sort((a, b) => clientName(a.id).localeCompare(clientName(b.id), 'fr'))
    .map((c) => `<a class="row" href="#/clients/${c.id}">
      <div class="row-main"><strong>${esc(clientName(c.id))}</strong>
        <div class="muted small">${esc([c.ville, c.tel, c.email].filter(Boolean).join(' · ') || 'Fiche à compléter')}</div></div>
      <div class="row-side muted small">${db().devis.filter((d) => d.clientId === c.id).length} devis</div></a>`).join('')
    || '<div class="empty">Aucun client.</div>';

  return {
    title: 'Clients',
    html: `
      <header class="head"><h1>Clients</h1><button class="btn primary" data-new>${icon('plus')} Nouveau client</button></header>
      <div class="toolbar"><label class="search">${icon('search')}<input type="search" placeholder="Rechercher un client…" data-q></label></div>
      <div class="list" data-list>${rows()}</div>`,
    bind(root) {
      $('[data-q]', root).addEventListener('input', (e) => { q = e.target.value; $('[data-list]', root).innerHTML = rows(); });
      $('[data-new]', root).addEventListener('click', () => {
        const c = { id: uid(), type: 'particulier', nom: '', prenom: '', societe: '', email: '', tel: '', adresse: '', cp: '', ville: '', notes: '' };
        db().clients.push(c); saveNow();
        location.hash = `#/clients/${c.id}`;
      });
    },
  };
}

const F = (c, k, label, attrs = '') =>
  `<label class="field">${label}<input data-k="${k}" value="${esc(c[k])}" ${attrs}></label>`;

export function clientEditView(id) {
  const c = db().clients.find((x) => x.id === id);
  if (!c) return { title: 'Introuvable', html: '<div class="empty">Client introuvable. <a href="#/clients">Retour</a></div>' };
  const docs = [
    ...db().devis.filter((d) => d.clientId === id).map((d) => ({ kind: 'devis', d })),
    ...db().factures.filter((d) => d.clientId === id).map((d) => ({ kind: 'factures', d })),
  ].sort((a, b) => (b.d.date || '').localeCompare(a.d.date || ''));

  return {
    title: clientName(id),
    html: `
      <header class="head"><a class="btn ghost" href="#/clients">${icon('back')}</a><h1 data-title>${esc(clientName(id))}</h1></header>
      <div class="actions">
        <button class="btn primary" data-devis>${icon('plus')} Devis pour ce client</button>
        ${c.tel ? `<a class="btn" href="tel:${esc(c.tel.replace(/\s/g, ''))}">${icon('phone')} Appeler</a>` : ''}
        ${c.email ? `<a class="btn" href="mailto:${esc(c.email)}">${icon('mail')} E-mail</a>` : ''}
        <button class="btn ghost danger" data-del>${icon('trash')}</button>
      </div>
      <section class="card grid2">
        <label class="field">Type<select data-k="type">
          <option value="particulier" ${c.type === 'particulier' ? 'selected' : ''}>Particulier</option>
          <option value="pro" ${c.type === 'pro' ? 'selected' : ''}>Professionnel</option></select></label>
        ${F(c, 'societe', 'Société')}
        ${F(c, 'prenom', 'Prénom')}
        ${F(c, 'nom', 'Nom')}
        ${F(c, 'tel', 'Téléphone', 'type="tel" inputmode="tel"')}
        ${F(c, 'email', 'E-mail', 'type="email" inputmode="email"')}
        ${F(c, 'adresse', 'Adresse')}
        <div class="grid2 tight">${F(c, 'cp', 'Code postal', 'inputmode="numeric"')}${F(c, 'ville', 'Ville')}</div>
        ${F(c, 'siret', 'SIRET (pro)')}
        <label class="field">Notes<textarea data-k="notes" rows="2">${esc(c.notes)}</textarea></label>
      </section>
      <h2>Historique</h2>
      <div class="list">${docs.map(({ kind, d }) => `<a class="row" href="#/${kind}/${d.id}">
        <div class="row-main"><strong>${esc(d.numero)}</strong><div class="muted small">${esc(d.objet || '')} · ${fmtDate(d.date)}</div></div>
        <div class="row-side"><strong>${eur(docTotals(d).ttc)}</strong>${statutBadge(kind, d)}</div></a>`).join('') || '<div class="empty small">Aucun document.</div>'}</div>`,
    bind(root) {
      $$('[data-k]', root).forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        c[el.dataset.k] = el.value; save();
        $('[data-title]', root).textContent = clientName(id);
      }));
      $('[data-devis]', root).addEventListener('click', () => { location.hash = `#/devis/${newDevis(id).id}`; });
      $('[data-del]', root).addEventListener('click', () => {
        if (docs.length && !confirm(`Ce client a ${docs.length} document(s). Ils seront conservés mais sans client. Supprimer quand même ?`)) return;
        if (!docs.length && !confirm('Supprimer ce client ?')) return;
        db().clients.splice(db().clients.indexOf(c), 1); saveNow(); location.hash = '#/clients';
      });
    },
  };
}

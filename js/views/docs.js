// Devis et factures : liste + éditeur rapide (même écran pour les deux).
import { db, save, saveNow, clientName, lineFrom, newDevis, newFacture, ouvrage, vente } from '../store.js';
import { docTotals, lineTotal } from '../pricing.js';
import { esc, eur, fmtDate, fmtNum, num, matches, uid, today, toast, $, $$, round2 } from '../utils.js';
import { icon } from '../icons.js';

export const STATUTS = {
  devis: { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé' },
  factures: { impayee: 'À payer', payee: 'Payée' },
};
const TVAS = [20, 10, 5.5, 0];

export function statutBadge(kind, d) {
  let st = d.statut;
  let label = STATUTS[kind][st] || st;
  if (kind === 'factures' && st === 'impayee' && d.echeance && d.echeance < today()) { st = 'retard'; label = 'En retard'; }
  if (kind === 'devis' && st === 'envoye' && d.validite && d.validite < today()) { st = 'expire'; label = 'Expiré'; }
  return `<span class="badge st-${st}">${label}</span>`;
}

const list = (kind) => (kind === 'devis' ? db().devis : db().factures);

// ---------------------------------------------------------------- Liste
export function docListView(kind) {
  const isDevis = kind === 'devis';
  const filters = { tous: 'Tous', ...STATUTS[kind] };
  let q = '', filtre = 'tous';

  const rows = () => list(kind)
    .filter((d) => filtre === 'tous' || d.statut === filtre)
    .filter((d) => !q || matches(`${d.numero} ${clientName(d.clientId)} ${d.objet} ${d.chantier}`, q))
    .map((d) => {
      const t = docTotals(d);
      return `<a class="row" href="#/${kind}/${d.id}">
        <div class="row-main"><strong>${esc(d.numero)}</strong> · ${esc(clientName(d.clientId))}
          <div class="muted small">${esc(d.objet || 'Sans objet')} · ${fmtDate(d.date)}${d.type === 'acompte' ? ' · acompte' : ''}</div></div>
        <div class="row-side"><strong>${eur(t.ttc)}</strong>${statutBadge(kind, d)}</div></a>`;
    }).join('') || `<div class="empty">Aucun ${isDevis ? 'devis' : 'facture'}${q || filtre !== 'tous' ? ' trouvé' : ' pour l’instant'}.</div>`;

  return {
    title: isDevis ? 'Devis' : 'Factures',
    html: `
      <header class="head"><h1>${isDevis ? 'Devis' : 'Factures'}</h1>
        <button class="btn primary" data-new>${icon('plus')} ${isDevis ? 'Nouveau devis' : 'Nouvelle facture'}</button></header>
      <div class="toolbar">
        <label class="search">${icon('search')}<input type="search" placeholder="Rechercher n°, client, objet…" data-q></label>
        <div class="chips">${Object.entries(filters).map(([k, v]) => `<button class="chip ${k === 'tous' ? 'on' : ''}" data-f="${k}">${v}</button>`).join('')}</div>
      </div>
      <div class="list" data-list>${rows()}</div>`,
    bind(root) {
      const refresh = () => ($('[data-list]', root).innerHTML = rows());
      $('[data-q]', root).addEventListener('input', (e) => { q = e.target.value; refresh(); });
      $$('[data-f]', root).forEach((b) => b.addEventListener('click', () => {
        filtre = b.dataset.f;
        $$('[data-f]', root).forEach((x) => x.classList.toggle('on', x === b));
        refresh();
      }));
      $('[data-new]', root).addEventListener('click', () => {
        const d = isDevis ? newDevis() : newFacture();
        location.hash = `#/${kind}/${d.id}`;
      });
    },
  };
}

// ---------------------------------------------------------------- Éditeur
function lineHTML(l) {
  if (l.type === 'titre') {
    return `<div class="line titre" data-id="${l.id}">
      <input class="in-title" data-field="designation" value="${esc(l.designation)}" placeholder="Titre de section (ex. Cuisine)">
      ${lineActions()}</div>`;
  }
  return `<div class="line" data-id="${l.id}">
    <textarea class="in-des" data-field="designation" rows="1" placeholder="Désignation">${esc(l.designation)}</textarea>
    <div class="line-nums">
      <div class="qty">
        <button class="ibtn" data-act="dec" aria-label="Moins">${icon('minus')}</button>
        <input data-field="qte" inputmode="decimal" value="${fmtNum(l.qte, 3)}" aria-label="Quantité">
        <button class="ibtn" data-act="inc" aria-label="Plus">${icon('plus')}</button>
      </div>
      <input class="in-unit" data-field="unite" value="${esc(l.unite)}" aria-label="Unité">
      <label class="pu">PU HT <input data-field="pu" inputmode="decimal" value="${fmtNum(l.pu)}"></label>
      <strong class="lt" data-lt>${eur(lineTotal(l))}</strong>
    </div>
    ${lineActions()}</div>`;
}
const lineActions = () => `<div class="line-act">
  <button class="ibtn" data-act="up" aria-label="Monter">${icon('up')}</button>
  <button class="ibtn" data-act="down" aria-label="Descendre">${icon('down')}</button>
  <button class="ibtn danger" data-act="del" aria-label="Supprimer">${icon('x')}</button></div>`;

function searchCatalog(q) {
  const { ouvrages, articles } = db();
  const res = [];
  for (const o of ouvrages) if (!q || matches(`${o.nom} ${o.famille}`, q)) res.push({ type: 'ouvrage', item: o, label: o.nom, sub: o.famille, prix: ouvrage(o).vente });
  if (q) for (const a of articles) if (matches(`${a.ref} ${a.designation} ${a.famille} ${a.fournisseur}`, q)) res.push({ type: 'article', item: a, label: a.designation, sub: `${a.ref} · ${a.fournisseur}`, prix: vente(a) });
  return res.slice(0, 30);
}

export function docEditView(kind, id) {
  const isDevis = kind === 'devis';
  const doc = list(kind).find((d) => d.id === id);
  if (!doc) return { title: 'Introuvable', html: `<div class="empty">Document introuvable. <a href="#/${kind}">Retour</a></div>` };
  const { clients, settings } = db();
  const favoris = [...db().ouvrages].sort((a, b) => (b.usage || 0) - (a.usage || 0)).slice(0, 8);
  const acomptes = isDevis ? db().factures.filter((f) => f.devisId === doc.id) : [];

  const html = `
    <header class="head">
      <a class="btn ghost" href="#/${kind}">${icon('back')}</a>
      <h1>${isDevis ? 'Devis' : doc.type === 'acompte' ? 'Facture d’acompte' : 'Facture'} <span class="muted">${esc(doc.numero)}</span></h1>
      <select class="status" data-doc="statut">${Object.entries(STATUTS[kind]).map(([k, v]) => `<option value="${k}" ${doc.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    </header>
    <div class="actions">
      <a class="btn" href="#/print/${kind}/${doc.id}">${icon('print')} PDF / Imprimer</a>
      ${isDevis ? `
        <button class="btn" data-action="facturer">${icon('facture')} Facturer</button>
        <button class="btn" data-action="acompte">${icon('facture')} Facture d’acompte</button>` : ''}
      <button class="btn" data-action="dupliquer">${icon('copy')} Dupliquer</button>
      <button class="btn ghost danger" data-action="supprimer">${icon('trash')}</button>
    </div>
    ${acomptes.length ? `<div class="note">Factures liées : ${acomptes.map((f) => `<a href="#/factures/${f.id}">${esc(f.numero)}</a> (${eur(docTotals(f).ttc)}, ${STATUTS.factures[f.statut]})`).join(', ')}</div>` : ''}

    <section class="card grid2">
      <label class="field">Client
        <div class="inline">
          <select data-doc="clientId"><option value="">— Choisir un client —</option>
            ${clients.map((c) => `<option value="${c.id}" ${doc.clientId === c.id ? 'selected' : ''}>${esc(clientName(c.id))}</option>`).join('')}</select>
          <button class="btn" data-action="newclient" title="Nouveau client">${icon('plus')}</button>
        </div></label>
      <label class="field">Objet<input data-doc="objet" value="${esc(doc.objet)}" placeholder="Ex. Rénovation électrique appartement"></label>
      <label class="field">Adresse du chantier<input data-doc="chantier" value="${esc(doc.chantier)}" placeholder="Si différente de celle du client"></label>
      <div class="grid2 tight">
        <label class="field">Date<input type="date" data-doc="date" value="${doc.date}"></label>
        ${isDevis
          ? `<label class="field">Valable jusqu’au<input type="date" data-doc="validite" value="${doc.validite || ''}"></label>`
          : `<label class="field">Échéance<input type="date" data-doc="echeance" value="${doc.echeance || ''}"></label>`}
      </div>
      ${!isDevis ? `<label class="field">Payée le<input type="date" data-doc="payeeLe" value="${doc.payeeLe || ''}"></label>` : ''}
    </section>

    <section class="card">
      <div class="adder">
        <label class="search big">${icon('search')}<input type="search" data-search placeholder="Ajouter : prise, va-et-vient, tableau, câble… (Entrée = 1er résultat)" autocomplete="off"></label>
        <div class="results" data-results hidden></div>
        <div class="chips favs">${favoris.map((o) => `<button class="chip" data-fav="${o.id}">${icon('plus')} ${esc(o.nom)}</button>`).join('')}</div>
        <div class="chips">
          <button class="chip" data-action="titre">${icon('title')} Titre de section</button>
          <button class="chip" data-action="libre">${icon('edit')} Ligne libre</button>
          ${!isDevis || doc.lignes.length ? `<button class="chip" data-action="majprix">Mettre à jour les prix</button>` : ''}
        </div>
      </div>
      <div class="lines" data-lines>${doc.lignes.map(lineHTML).join('') || ''}</div>
      <div class="empty small" data-emptylines ${doc.lignes.length ? 'hidden' : ''}>Tapez dans la recherche ou touchez un ouvrage ci-dessus pour l’ajouter. Touchez-le à nouveau pour augmenter la quantité.</div>
    </section>

    <section class="card">
      <label class="field">Conditions / notes (imprimées sur le document)
        <textarea data-doc="notes" rows="3">${esc(doc.notes)}</textarea></label>
    </section>

    <div class="totals" data-totals></div>`;

  return {
    title: doc.numero,
    keepScroll: false,
    html,
    bind(root) {
      const linesEl = $('[data-lines]', root);
      const persist = () => { doc.updatedAt = Date.now(); save(); };

      const drawTotals = () => {
        const t = docTotals(doc);
        $('[data-totals]', root).innerHTML = `
          <div class="tot-row">
            <label>Remise %<input data-doc="remise" inputmode="decimal" value="${fmtNum(doc.remise)}"></label>
            <label>TVA<select data-doc="tva">${TVAS.map((v) => `<option value="${v}" ${Number(doc.tva) === v ? 'selected' : ''}>${fmtNum(v)} %</option>`).join('')}</select></label>
            <div><span class="muted small">Total HT</span><strong>${eur(t.ht)}</strong></div>
            <div><span class="muted small">TVA</span><strong>${eur(t.tva)}</strong></div>
            <div class="ttc"><span class="small">Total TTC</span><strong>${eur(t.ttc)}</strong></div>
          </div>
          <div class="tot-int muted small">Interne (non imprimé) : main d’œuvre ${fmtNum(t.heures, 1)} h · coût ${eur(t.cout)} ·
            marge <strong class="${t.marge < 0 ? 'neg' : ''}">${eur(t.marge)} (${fmtNum(t.margePct, 0)} %)</strong></div>`;
        bindDocFields($('[data-totals]', root));
      };

      const bindDocFields = (scope) => $$('[data-doc]', scope).forEach((el) => {
        el.addEventListener(el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input', () => {
          const k = el.dataset.doc;
          doc[k] = ['remise', 'tva'].includes(k) ? num(el.value) : el.value;
          if (k === 'statut' && isDevis && el.value === 'accepte') doc.accepteLe ||= today();
          if (k === 'statut' && !isDevis) { if (el.value === 'payee' && !doc.payeeLe) { doc.payeeLe = today(); const p = $('[data-doc="payeeLe"]', root); if (p) p.value = doc.payeeLe; } }
          persist();
          if (k === 'tva') drawTotals();
          if (k === 'remise') updateTotalsOnly();
        });
      });

      const updateTotalsOnly = () => {
        // Met à jour les montants sans redessiner les champs (garde le focus).
        const t = docTotals(doc);
        const strongs = $$('.tot-row > div strong', root);
        if (strongs.length === 3) { strongs[0].textContent = eur(t.ht); strongs[1].textContent = eur(t.tva); strongs[2].textContent = eur(t.ttc); }
        const int = $('.tot-int', root);
        if (int) int.innerHTML = `Interne (non imprimé) : main d’œuvre ${fmtNum(t.heures, 1)} h · coût ${eur(t.cout)} ·
          marge <strong class="${t.marge < 0 ? 'neg' : ''}">${eur(t.marge)} (${fmtNum(t.margePct, 0)} %)</strong>`;
      };

      const autoGrow = (ta) => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
      const drawLines = () => {
        linesEl.innerHTML = doc.lignes.map(lineHTML).join('');
        $('[data-emptylines]', root).hidden = doc.lignes.length > 0;
        $$('textarea', linesEl).forEach(autoGrow);
        updateTotalsOnly();
      };

      const flash = (lineId) => {
        const el = $(`.line[data-id="${lineId}"]`, linesEl);
        if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); setTimeout(() => el.classList.remove('flash'), 700); }
      };

      const addItem = (type, item) => {
        const existing = doc.lignes.find((l) => l.refId === item.id && l.type === type);
        let target;
        if (existing) { existing.qte = round2(num(existing.qte) + 1); target = existing; }
        else { target = lineFrom(type, item); doc.lignes.push(target); }
        if (type === 'ouvrage') item.usage = (item.usage || 0) + 1;
        persist(); drawLines(); flash(target.id);
        toast(`${type === 'ouvrage' ? item.nom : item.designation} · qté ${fmtNum(target.qte)}`);
      };

      // ---- Recherche catalogue
      const input = $('[data-search]', root);
      const resultsEl = $('[data-results]', root);
      let results = [];
      const drawResults = () => {
        results = searchCatalog(input.value.trim());
        if (!input.value.trim() && document.activeElement !== input) { resultsEl.hidden = true; return; }
        resultsEl.hidden = false;
        resultsEl.innerHTML = results.map((r, i) => `<button class="result" data-r="${i}">
            <span class="tag ${r.type}">${r.type === 'ouvrage' ? 'Ouvrage' : 'Article'}</span>
            <span class="r-label">${esc(r.label)}<small class="muted">${esc(r.sub)}</small></span>
            <strong>${eur(r.prix)}</strong></button>`).join('')
          || `<div class="empty small">Rien trouvé. <button class="link" data-action="libre">Ajouter « ${esc(input.value)} » en ligne libre</button></div>`;
      };
      input.addEventListener('input', drawResults);
      input.addEventListener('focus', drawResults);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && results[0]) { e.preventDefault(); addItem(results[0].type, results[0].item); input.select(); resultsEl.hidden = true; }
        if (e.key === 'Escape') { input.value = ''; resultsEl.hidden = true; input.blur(); }
      });
      resultsEl.addEventListener('mousedown', (e) => e.preventDefault()); // garde le focus dans la recherche
      resultsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]');
        if (b) { const r = results[+b.dataset.r]; addItem(r.type, r.item); }
      });
      input.addEventListener('blur', () => { resultsEl.hidden = true; });

      $$('[data-fav]', root).forEach((b) => b.addEventListener('click', () => {
        const o = db().ouvrages.find((x) => x.id === b.dataset.fav);
        if (o) addItem('ouvrage', o);
      }));

      // ---- Saisie dans les lignes
      linesEl.addEventListener('input', (e) => {
        const f = e.target.dataset.field;
        const lineEl = e.target.closest('.line');
        if (!f || !lineEl) return;
        const l = doc.lignes.find((x) => x.id === lineEl.dataset.id);
        l[f] = f === 'qte' || f === 'pu' ? num(e.target.value) : e.target.value;
        if (e.target.tagName === 'TEXTAREA') autoGrow(e.target);
        const lt = $('[data-lt]', lineEl);
        if (lt) lt.textContent = eur(lineTotal(l));
        persist(); updateTotalsOnly();
      });
      linesEl.addEventListener('focusin', (e) => { if (e.target.matches('input[inputmode]')) e.target.select(); });
      linesEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const lineEl = b.closest('.line');
        const i = doc.lignes.findIndex((x) => x.id === lineEl.dataset.id);
        const l = doc.lignes[i];
        const act = b.dataset.act;
        if (act === 'inc' || act === 'dec') {
          l.qte = Math.max(0, round2(num(l.qte) + (act === 'inc' ? 1 : -1)));
          $('[data-field="qte"]', lineEl).value = fmtNum(l.qte, 3);
          $('[data-lt]', lineEl).textContent = eur(lineTotal(l));
          persist(); updateTotalsOnly(); return;
        }
        if (act === 'del') doc.lignes.splice(i, 1);
        if (act === 'up' && i > 0) [doc.lignes[i - 1], doc.lignes[i]] = [doc.lignes[i], doc.lignes[i - 1]];
        if (act === 'down' && i < doc.lignes.length - 1) [doc.lignes[i + 1], doc.lignes[i]] = [doc.lignes[i], doc.lignes[i + 1]];
        persist(); drawLines();
        if (act !== 'del') flash(l.id);
      });

      // ---- Actions
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        const a = b.dataset.action;
        if (a === 'titre' || a === 'libre') {
          const l = a === 'titre'
            ? { id: uid(), type: 'titre', designation: '' }
            : { id: uid(), type: 'libre', designation: input.value.trim(), unite: 'u', qte: 1, pu: 0, cout: 0, heures: 0 };
          doc.lignes.push(l); input.value = ''; resultsEl.hidden = true;
          persist(); drawLines();
          const el = $(`.line[data-id="${l.id}"] [data-field="${a === 'libre' && l.designation ? 'pu' : 'designation'}"]`, linesEl);
          el?.focus();
        }
        if (a === 'majprix') {
          if (!confirm('Recalculer les prix des lignes à partir de la bibliothèque actuelle ? Les prix modifiés à la main seront remplacés.')) return;
          for (const l of doc.lignes) {
            const src = l.type === 'ouvrage' ? db().ouvrages.find((o) => o.id === l.refId) : l.type === 'article' ? db().articles.find((x) => x.id === l.refId) : null;
            if (!src) continue;
            const fresh = lineFrom(l.type, src);
            Object.assign(l, { pu: fresh.pu, cout: fresh.cout, heures: fresh.heures });
          }
          persist(); drawLines(); toast('Prix mis à jour');
        }
        if (a === 'newclient') {
          const nom = prompt('Nom du client (vous compléterez sa fiche plus tard) :');
          if (!nom) return;
          const c = { id: uid(), type: 'particulier', nom, prenom: '', societe: '', email: '', tel: '', adresse: '', cp: '', ville: '', notes: '' };
          db().clients.push(c); doc.clientId = c.id; saveNow();
          const sel = $('[data-doc="clientId"]', root);
          sel.insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(nom)}</option>`);
          sel.value = c.id;
        }
        if (a === 'dupliquer') {
          const copy = isDevis ? newDevis(doc.clientId) : newFacture({ clientId: doc.clientId });
          Object.assign(copy, { objet: doc.objet, chantier: doc.chantier, remise: doc.remise, tva: doc.tva, notes: doc.notes,
            lignes: doc.lignes.map((l) => ({ ...l, id: uid() })) });
          saveNow(); location.hash = `#/${kind}/${copy.id}`; toast('Copie créée');
        }
        if (a === 'supprimer') {
          if (!confirm(`Supprimer définitivement ${doc.numero} ?`)) return;
          const arr = list(kind); arr.splice(arr.indexOf(doc), 1); saveNow(); location.hash = `#/${kind}`;
        }
        if (a === 'facturer') facturer(doc);
        if (a === 'acompte') factureAcompte(doc);
      });

      bindDocFields(root);
      drawTotals();
      $$('textarea', linesEl).forEach(autoGrow);
    },
  };
}

function baseFromDevis(d) {
  return { clientId: d.clientId, objet: d.objet, chantier: d.chantier, tva: d.tva, devisId: d.id };
}

function factureAcompte(d) {
  const t = docTotals(d);
  if (t.ht <= 0) return alert('Le devis est vide.');
  const pct = num(prompt('Pourcentage d’acompte :', db().settings.acompte));
  if (!(pct > 0 && pct <= 100)) return;
  const f = newFacture({
    ...baseFromDevis(d), type: 'acompte',
    notes: db().settings.mentionsFacture,
    lignes: [{ id: uid(), type: 'libre', designation: `Acompte de ${fmtNum(pct)} % sur le devis ${d.numero} du ${fmtDate(d.date)}${d.objet ? ' – ' + d.objet : ''}`,
      unite: 'forfait', qte: 1, pu: round2(t.ht * pct / 100), cout: 0, heures: 0 }],
  });
  if (d.statut !== 'accepte') { d.statut = 'accepte'; d.accepteLe ||= today(); }
  saveNow(); location.hash = `#/factures/${f.id}`; toast('Facture d’acompte créée');
}

function facturer(d) {
  if (!d.lignes.length) return alert('Le devis est vide.');
  const deja = db().factures.filter((f) => f.devisId === d.id);
  if (deja.some((f) => f.type !== 'acompte') && !confirm('Une facture finale existe déjà pour ce devis. En créer une autre ?')) return;
  const deductions = deja.filter((f) => f.type === 'acompte').map((f) => ({
    id: uid(), type: 'libre', designation: `Déduction acompte facturé (${f.numero} du ${fmtDate(f.date)})`,
    unite: 'forfait', qte: 1, pu: -docTotals(f).ht, cout: 0, heures: 0,
  }));
  // La remise du devis est reportée sur la facture ; les déductions sont des montants HT déjà remisés,
  // donc on applique la remise ligne par ligne pour ne pas la compter deux fois sur les acomptes.
  const k = 1 - (Number(d.remise) || 0) / 100;
  const lignes = d.lignes.map((l) => (l.type === 'titre' ? { ...l, id: uid() } : { ...l, id: uid(), pu: round2(l.pu * k), cout: l.cout }));
  const f = newFacture({ ...baseFromDevis(d), remise: 0, notes: db().settings.mentionsFacture, lignes: [...lignes, ...deductions] });
  if (d.statut !== 'accepte') { d.statut = 'accepte'; d.accepteLe ||= today(); }
  saveNow(); location.hash = `#/factures/${f.id}`; toast('Facture créée à partir du devis');
}


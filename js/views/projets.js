// Projets : plan d'architecte, installation, liaisons, calques, tableau éditable, unifilaire, vérification, devis.
import { db, save, saveNow, clientName, newDevis, lineFrom, vente } from '../store.js';
import { articleNet } from '../pricing.js';
import { TYPES, PALETTE, LAYERS, OPENINGS, ARCHI_TOOLS, glyph, archiIcon, isCommand, isReceiver, CAT_LAYER } from '../projet/symbols.js';
import {
  ROOM_TYPES, roomOf, roomArea, surfaceHabitable, buildCircuits, composeTableau, metre, verifier, normalize,
  figerTableau, resetAuto, autoLink, isPowered, DIFF_TYPES, SECTIONS_CIRCUIT, CALIBRES_CIRCUIT, CALIBRES_ID, EXTRA_MODULES, MAX_CIRCUITS_PAR_ID,
} from '../projet/model.js';
import { S, planContent, planBounds, planSVG, tableauSVG, unifilaireSVG, etiquettesHTML, circuitColors, colorOf, etiquette, itemLayer, wallFrame } from '../projet/render.js';
import { wallsFromRooms, nearestWall, projectOnSegment, polyPerimeter, rectPts, wallLength, bbox } from '../projet/geom.js';
import { exempleT3 } from '../projet/exemple.js';
import { esc, fmtNum, fmtDate, num, uid, today, toast, round2, matches, $, $$ } from '../utils.js';
import { icon } from '../icons.js';

const analyse = (p) => {
  const circuits = buildCircuits(p);
  const tab = composeTableau(p, circuits);
  return { circuits, tab, longueurs: metre(p, circuits), checks: verifier(p, circuits, tab) };
};
const symSVG = (t) => `<svg viewBox="-17 -17 34 34" fill="none" stroke="currentColor" stroke-width="1.8">${glyph(t)}</svg>`;
const archiSVG = (t) => `<svg viewBox="-16 -16 32 32" fill="none" stroke="currentColor" stroke-width="1.8">${archiIcon(t)}</svg>`;
const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(label)}</option>`;

// ---------------------------------------------------------------- Liste
export function projetsView() {
  const list = db().projets.map(normalize);
  return {
    title: 'Plans',
    html: `
      <header class="head"><h1>Plans & installations</h1>
        <button class="btn primary" data-new>${icon('plus')} Nouveau projet</button></header>
      <p class="muted small">Dessinez le plan (murs, portes, fenêtres, pièces), posez l’installation et reliez les commandes : circuits, tableau, schéma unifilaire et devis suivent automatiquement.</p>
      <div class="list">${list.map((p) => `<a class="row" href="#/projets/${p.id}"><div class="row-main"><strong>${esc(p.nom)}</strong>
          <div class="muted small">${esc(clientName(p.clientId))} · ${p.rooms.length} pièce(s) · ${p.items.filter((i) => TYPES[i.type]?.ouvrage).length} point(s) · ${fmtNum(surfaceHabitable(p), 0)} m²</div></div>
          <div class="row-side muted small">${fmtDate(p.date)}</div></a>`).join('')
        || `<div class="empty">Aucun projet. <button class="link" data-exemple>Ouvrir l’exemple d’un T3 équipé</button></div>`}</div>`,
    bind(root) {
      const create = (exemple) => {
        const base = exemple ? exempleT3() : {};
        const p = normalize({ id: uid(), nom: exemple ? 'Exemple – T3 80 m²' : `Projet ${db().projets.length + 1}`, clientId: '', adresse: '', date: today(), createdAt: Date.now(), ...base });
        db().projets.unshift(p); saveNow();
        location.hash = `#/projets/${p.id}`;
      };
      $('[data-new]', root).addEventListener('click', () => create(confirm('Partir de l’exemple d’un T3 déjà dessiné et équipé ?\n\nOK = exemple · Annuler = plan vide')));
      $('[data-exemple]', root)?.addEventListener('click', () => create(true));
    },
  };
}

// ---------------------------------------------------------------- Projet
export function projetView(id, tab = 'plan') {
  const p = db().projets.find((x) => x.id === id);
  if (!p) return { html: '<div class="empty">Projet introuvable. <a href="#/projets">Retour</a></div>' };
  normalize(p);
  const a = analyse(p);
  const nErr = a.checks.filter((c) => c.level === 'erreur').length;
  const TABS = [['plan', 'Plan'], ['tableau', 'Tableau'], ['unifilaire', 'Schéma unifilaire'], ['verif', `Vérification${nErr ? ` <span class="badge st-refuse">${nErr}</span>` : ' ✓'}`]];

  return {
    title: p.nom,
    html: `
      <header class="head no-print">
        <a class="btn ghost" href="#/projets">${icon('back')}</a>
        <input class="title-input" data-pnom value="${esc(p.nom)}" aria-label="Nom du projet">
        <button class="btn" data-print>${icon('print')}<span class="hide-sm">Imprimer</span></button>
        <button class="btn primary" data-devis>${icon('devis')} Générer le devis</button>
      </header>
      <div class="tabs no-print">${TABS.map(([k, l]) => `<a href="#/projets/${p.id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</div>
      <div data-tab></div>
      <div class="print-only" data-printzone></div>`,
    bind(root) {
      $('[data-pnom]', root).addEventListener('input', (e) => { p.nom = e.target.value; save(); });
      $('[data-devis]', root).addEventListener('click', () => genererDevis(p));
      const printZone = $('[data-printzone]', root);
      const doPrint = (body) => {
        printZone.innerHTML = `<div class="p-proj"><h1>${esc(p.nom)}</h1><div>${esc(clientName(p.clientId))}${p.adresse ? ' · ' + esc(p.adresse) : ''} · ${fmtDate(today())} · ${fmtNum(surfaceHabitable(p), 0)} m²</div></div>${body}`;
        window.print();
      };
      root.printEtiquettes = () => { const x = analyse(p); doPrint(etiquettesHTML(x.tab, x.circuits)); };
      $('[data-print]', root).addEventListener('click', () => {
        const x = analyse(p);
        doPrint(tab === 'plan' ? planSVG(p, x.circuits) + legendHTML(x.circuits, x.longueurs)
          : tab === 'tableau' ? tableauSVG(x.tab, x.circuits) + circuitsTable(x)
          : tab === 'unifilaire' ? unifilaireSVG(x.tab, x.circuits, x.longueurs) : verifHTML(x));
      });
      const zone = $('[data-tab]', root);
      if (tab === 'plan') { zone.innerHTML = planHTML(); planEditor(root, p); }
      else if (tab === 'tableau') tableauEditor(root, zone, p);
      else if (tab === 'unifilaire') zone.innerHTML = a.circuits.length ? `<section class="card"><h3>Schéma unifilaire</h3><div class="svg-box">${unifilaireSVG(a.tab, a.circuits, a.longueurs)}</div>
        <p class="muted small">Les noms, étiquettes, calibres et la répartition se modifient dans l’onglet Tableau.</p></section>` : '<div class="empty">Aucun circuit pour l’instant.</div>';
      else zone.innerHTML = verifHTML(a);
    },
  };
}

// ---------------------------------------------------------------- Parties statiques
function legendHTML(circuits, longueurs, clickable = false) {
  return `<div class="legend">${circuits.map((c) => `<${clickable ? `button type="button" data-hl="${c.id}"` : 'span'} class="leg"><i style="background:${colorOf(circuits, c)}"></i>${esc(etiquette(c))} · ${c.calibre} A · ${fmtNum(c.section)} mm²${longueurs?.get(c.id) ? ` · ${longueurs.get(c.id)} m` : ''}</${clickable ? 'button' : 'span'}>`).join('')}</div>`;
}

function circuitsTable({ circuits, tab, longueurs }) {
  const idOf = (c) => tab.ids.find((d) => d.circuits.includes(c));
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th></th><th>Circuit</th><th>Points</th><th>Section</th><th>Protection</th><th>Différentiel</th><th>Câble</th></tr></thead>
    <tbody>${circuits.map((c, i) => `<tr><td><i class="dot" style="background:${colorOf(circuits, c)}"></i>${i + 1}</td><td>${esc(etiquette(c))}</td><td>${c.items.length}${c.puissance ? ` (${fmtNum(c.puissance)} W)` : ''}</td>
      <td>${fmtNum(c.section)} mm²</td><td>${c.calibre} A</td><td>${esc(idOf(c)?.nom || '')} (${idOf(c)?.type})</td><td>${longueurs.get(c.id) || 0} m</td></tr>`).join('')}</tbody></table></div>`;
}

function verifHTML(a) {
  const ic = { erreur: '✖', attention: '!', ok: '✓' };
  const order = { erreur: 0, attention: 1, ok: 2 };
  return `<section class="card"><h3>Contrôle NF C 15-100 (logement)</h3><ul class="checks">${[...a.checks].sort((x, y) => order[x.level] - order[y.level])
    .map((c) => `<li class="ck-${c.level}"><b>${ic[c.level]}</b>${esc(c.msg)}</li>`).join('')}</ul>
    <p class="muted small">Contrôle des règles principales (prises et éclairages par pièce, commandes, circuits, différentiels, réserve). Il ne remplace pas le contrôle Consuel.</p></section>`;
}

// ---------------------------------------------------------------- Éditeur de tableau
function tableauEditor(root, zone, p) {
  const render = () => {
    const a = analyse(p);
    const { tab, circuits } = a;
    if (!circuits.length && !p.diffs?.length) { zone.innerHTML = '<div class="empty">Posez des prises et des éclairages sur le plan : le tableau se compose tout seul.</div>'; return; }
    const manual = tab.manual;
    const diffSel = (cur, attrs) => `<select ${attrs}>${tab.ids.map((d) => opt(d.id, d.nom, cur)).join('')}</select>`;
    const dis = manual ? '' : 'disabled';
    zone.innerHTML = `
      <div class="mode-bar ${manual ? 'manual' : ''}">
        ${manual ? '<b>Tableau personnalisé.</b> Les nouveaux points posés sur le plan sont ajoutés automatiquement.'
          : '<b>Répartition automatique.</b> Personnalisez pour renommer, déplacer les circuits, modifier les étiquettes et ajouter des modules.'}
        <span class="sp"></span>
        ${manual ? '<button class="btn ghost" data-t="reset">Revenir en automatique</button>' : '<button class="btn primary" data-t="figer">Personnaliser le tableau</button>'}
        <button class="btn" data-t="etiq">${icon('print')} Étiquettes</button>
      </div>
      <div class="kpis">
        <div class="kpi"><span>Circuits</span><strong>${circuits.length}</strong><small>${tab.aux.length} auxiliaire(s) · ${p.extras.length} module(s) ajouté(s)</small></div>
        <div class="kpi"><span>Différentiels 30 mA</span><strong>${tab.ids.length}</strong><small>${tab.ids.filter((d) => d.type !== 'AC').length} type A/F/B · ${tab.ids.filter((d) => d.type === 'AC').length} type AC</small></div>
        <div class="kpi"><span>Coffret</span><strong>${tab.rows.length} rangée(s)</strong><small>${tab.modules} / ${tab.capacite} modules</small></div>
        <div class="kpi ${tab.reserve < 0.2 ? 'alert' : ''}"><span>Réserve</span><strong>${Math.round(tab.reserve * 100)} %</strong><small>minimum 20 %</small></div>
      </div>
      <section class="card"><h3>Vue du tableau</h3><div class="svg-box" data-board>${tableauSVG(tab, circuits)}</div></section>
      <section class="card">
        <h3>Différentiels, circuits et étiquettes</h3>
        <div class="diffs">${tab.ids.map((d) => `
          <div class="diff-card ${d.type !== 'AC' ? 'typeA' : ''}">
            <div class="diff-head">
              <input data-d="${d.id}" data-f="nom" value="${esc(d.nom)}" ${dis} aria-label="Nom du différentiel">
              <select data-d="${d.id}" data-f="type" ${dis}>${DIFF_TYPES.map((t) => opt(t, 'Type ' + t, d.type)).join('')}</select>
              <select data-d="${d.id}" data-f="calibre" ${dis}>${CALIBRES_ID.map((c) => opt(c, c + ' A', d.calibre)).join('')}</select>
              <span class="small ${d.circuits.length > MAX_CIRCUITS_PAR_ID ? 'neg' : 'muted'}">${d.circuits.length}/${MAX_CIRCUITS_PAR_ID} circuits</span>
              ${manual ? `<button class="ibtn danger" data-t="deldiff" data-id="${d.id}" title="Supprimer ce différentiel">${icon('trash')}</button>` : ''}
            </div>
            <div class="crows">${d.circuits.map((c) => `
              <div class="crow" data-c="${c.id}">
                <i class="dot" style="background:${colorOf(circuits, c)}"></i>
                <input data-cf="etiquette" value="${esc(etiquette(c))}" ${dis} aria-label="Étiquette" title="Étiquette (imprimée sur le tableau)">
                <select data-cf="section" ${dis}>${SECTIONS_CIRCUIT.map((s) => opt(s, fmtNum(s) + ' mm²', c.section)).join('')}</select>
                <select data-cf="calibre" ${dis}>${CALIBRES_CIRCUIT.map((s) => opt(s, s + ' A', c.calibre)).join('')}</select>
                ${diffSel(d.id, `data-cf="diffId" ${dis} title="Déplacer vers un autre différentiel"`)}
                <span class="muted small">${c.items.length} pt${c.auto ? ' · auto' : ''}</span>
                ${manual ? `<button class="ibtn" data-t="up" data-id="${c.id}">${icon('up')}</button><button class="ibtn" data-t="down" data-id="${c.id}">${icon('down')}</button>
                  ${!c.auto ? `<button class="ibtn danger" data-t="delc" data-id="${c.id}" title="Supprimer le circuit (ses points repassent en automatique)">${icon('x')}</button>` : ''}` : ''}
              </div>`).join('') || '<div class="muted small">Aucun circuit.</div>'}
              ${p.extras.filter((e) => e.diffId === d.id).map((e) => extraRow(e, tab, dis)).join('')}
            </div>
          </div>`).join('')}
          ${p.extras.filter((e) => !tab.ids.some((d) => d.id === e.diffId)).length ? `<div class="diff-card"><div class="diff-head"><b>Tête de tableau</b></div><div class="crows">${p.extras.filter((e) => !tab.ids.some((d) => d.id === e.diffId)).map((e) => extraRow(e, tab, dis)).join('')}</div></div>` : ''}
        </div>
        ${manual ? `<div class="chips add-row">
          <button class="btn" data-t="adddiff">${icon('plus')} Différentiel</button>
          <button class="btn" data-t="addc">${icon('plus')} Circuit libre / réserve</button>
          <select data-t="addextra"><option value="">+ Ajouter un module…</option>${Object.entries(EXTRA_MODULES).map(([k, v]) => opt(k, `${v.label} (${v.modules} mod.)`, '')).join('')}</select>
        </div>` : ''}
      </section>
      <section class="card"><h3>Étiquettes à imprimer</h3><p class="muted small">Une case = un module de 18 mm, à découper et coller sous chaque rangée.</p><div class="etiq-preview">${etiquettesHTML(tab, circuits)}</div></section>`;
  };

  const resolveCircuit = (cid) => {
    if (!cid.startsWith('auto-')) return p.circuits.find((c) => c.id === cid);
    const c = buildCircuits(p).find((x) => x.id === cid);
    figerTableau(p, uid);
    return p.circuits.find((x) => x.id === p.items.find((i) => i.id === c.items[0])?.circuitId);
  };
  const refreshBoard = () => { const a = analyse(p); const b = $('[data-board]', zone); if (b) b.innerHTML = tableauSVG(a.tab, a.circuits); };
  const touch = () => { p.updatedAt = Date.now(); save(); };

  zone.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.d && el.dataset.f === 'nom') { const d = p.diffs?.find((x) => x.id === el.dataset.d); if (d) { d.nom = el.value; touch(); refreshBoard(); } }
    if (el.dataset.cf === 'etiquette') { const c = resolveCircuit(el.closest('[data-c]').dataset.c); if (c) { c.etiquette = el.value; el.closest('[data-c]').dataset.c = c.id; touch(); refreshBoard(); } }
    if (el.dataset.ef === 'label') { const x = p.extras.find((z) => z.id === el.closest('[data-e]').dataset.e); x.label = el.value; touch(); refreshBoard(); }
  });
  zone.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.d && el.dataset.f !== 'nom') { const d = p.diffs?.find((x) => x.id === el.dataset.d); if (d) d[el.dataset.f] = el.dataset.f === 'calibre' ? num(el.value) : el.value; }
    else if (el.dataset.cf && el.dataset.cf !== 'etiquette') {
      const c = resolveCircuit(el.closest('[data-c]').dataset.c);
      if (c) c[el.dataset.cf] = el.dataset.cf === 'diffId' ? el.value : num(el.value);
    } else if (el.dataset.ef === 'diffId' || el.dataset.ef === 'modules') {
      const x = p.extras.find((z) => z.id === el.closest('[data-e]').dataset.e);
      x[el.dataset.ef] = el.dataset.ef === 'modules' ? Math.max(1, num(el.value)) : el.value;
    } else if (el.dataset.t === 'addextra' && el.value) {
      const m = EXTRA_MODULES[el.value];
      p.extras.push({ id: uid(), kind: el.value, label: m.label, modules: m.modules, diffId: el.value === 'parafoudre' ? '' : p.diffs?.[0]?.id || '' });
    } else return;
    touch(); render();
  });
  zone.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b || b.tagName === 'SELECT') return;
    const t = b.dataset.t;
    if (t === 'figer') { figerTableau(p, uid); toast('Tableau personnalisable'); }
    if (t === 'reset') { if (!confirm('Revenir à la répartition automatique ? Les noms, étiquettes et déplacements seront perdus.')) return; resetAuto(p); }
    if (t === 'etiq') { root.printEtiquettes(); return; }
    if (t === 'adddiff') p.diffs.push({ id: uid(), nom: 'ID' + (p.diffs.length + 1), type: 'AC', calibre: 40 });
    if (t === 'deldiff') {
      if (p.diffs.length <= 1) return alert('Il faut au moins un différentiel.');
      p.diffs = p.diffs.filter((d) => d.id !== b.dataset.id);
      for (const c of p.circuits) if (c.diffId === b.dataset.id) delete c.diffId;
      for (const x of p.extras) if (x.diffId === b.dataset.id) x.diffId = '';
    }
    if (t === 'addc') {
      const nom = prompt('Nom du circuit (ex. Prises extérieures, Portail, Réserve) :', 'Réserve');
      if (!nom) return;
      p.circuits.push({ id: uid(), nom, cat: 'divers', section: 2.5, calibre: 20, typeA: false, diffId: p.diffs[p.diffs.length - 1].id });
    }
    if (t === 'delc') {
      p.circuits = p.circuits.filter((c) => c.id !== b.dataset.id);
      for (const it of p.items) if (it.circuitId === b.dataset.id) delete it.circuitId;
    }
    if (t === 'up' || t === 'down') {
      const c = resolveCircuit(b.dataset.id);
      const same = p.circuits.filter((x) => x.diffId === c.diffId);
      const j = same.indexOf(c) + (t === 'up' ? -1 : 1);
      if (j < 0 || j >= same.length) return;
      const i1 = p.circuits.indexOf(c), i2 = p.circuits.indexOf(same[j]);
      [p.circuits[i1], p.circuits[i2]] = [p.circuits[i2], p.circuits[i1]];
    }
    if (t === 'dele') p.extras = p.extras.filter((x) => x.id !== b.dataset.id);
    touch(); render();
  });
  render();
}

const extraRow = (e, tab, dis) => `<div class="crow extra" data-e="${e.id}">
  <i class="dot" style="background:#94a3b8"></i>
  <input data-ef="label" value="${esc(e.label)}" ${dis} aria-label="Nom du module">
  <select data-ef="modules" ${dis}>${[1, 2, 3, 4].map((m) => opt(m, m + ' mod.', e.modules)).join('')}</select>
  <select data-ef="diffId" ${dis}>${opt('', 'Tête de tableau', e.diffId)}${tab.ids.map((d) => opt(d.id, d.nom, e.diffId)).join('')}</select>
  <span class="muted small">module</span>
  ${dis ? '' : `<button class="ibtn danger" data-t="dele" data-id="${e.id}">${icon('x')}</button>`}</div>`;

// ---------------------------------------------------------------- Éditeur de plan
function planHTML() {
  return `
    <div class="pal-bar no-print">
      <button class="tool fixed" data-tool="select" title="Sélection (Échap)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3l14 8-6 2-3 6z"/></svg><span>Sélection</span></button>
      <button class="tool fixed" data-tool="link" title="Relier une commande à un récepteur"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2.5"><path d="M4 18 Q12 2 20 8"/></svg><span>Relier</span></button>
      <div class="pal-cats">${PALETTE.map(([k, l], i) => `<button class="chip ${i === 0 ? 'on' : ''}" data-cat="${k}">${l}</button>`).join('')}</div>
      <label class="search pal-search">${icon('search')}<input type="search" data-palsearch placeholder="Chercher un symbole…"></label>
    </div>
    <div class="palette no-print" data-palette></div>
    <div class="tool-opts no-print" data-opts></div>
    <div class="plan-wrap">
      <div class="plan-stage">
        <svg data-svg xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif"><g data-world></g></svg>
        <div class="zoom no-print">
          <button class="ibtn" data-z="in" title="Zoom +">${icon('plus')}</button>
          <button class="ibtn" data-z="out" title="Zoom −">${icon('minus')}</button>
          <button class="ibtn" data-z="fit" title="Ajuster"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
          <button class="ibtn" data-z="undo" title="Annuler (Ctrl+Z)"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/></svg></button>
          <button class="ibtn" data-z="redo" title="Rétablir"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/></svg></button>
        </div>
        <div class="plan-hint" data-hint></div>
      </div>
      <aside class="plan-side card">
        <div class="seg"><button data-side="props" class="on">Propriétés</button><button data-side="list">Éléments</button><button data-side="layers">Calques</button></div>
        <div data-sidebody></div>
      </aside>
    </div>
    <div data-legend></div>`;
}

const HINTS = {
  select: 'Touchez un élément pour le modifier, glissez-le pour le déplacer. Glissez le fond pour vous déplacer ; pincez ou molette pour zoomer.',
  link: 'Touchez une commande (interrupteur, poussoir…) puis les récepteurs à piloter. Touchez à nouveau un récepteur relié pour défaire la liaison.',
  mur: 'Touchez le point de départ puis chaque angle : les murs s’enchaînent. Double-touchez, Entrée ou Échap pour terminer. Accroche aux extrémités et à l’équerre.',
  piece: 'Glissez pour dessiner une pièce rectangulaire.',
  poly: 'Touchez chaque angle de la pièce, puis le premier point (ou Entrée) pour la fermer. Idéal pour les pièces en L.',
};
const EPAISSEURS = [0.05, 0.07, 0.1, 0.15, 0.2, 0.25, 0.3];

function planEditor(root, p) {
  const svg = $('[data-svg]', root), world = $('[data-world]', root);
  const side = $('[data-sidebody]', root), legend = $('[data-legend]', root), hint = $('[data-hint]', root);
  const palette = $('[data-palette]', root), optsEl = $('[data-opts]', root);
  let tool = 'select', cat = PALETTE[0][0], sel = null, k = 1, tx = 0, ty = 0, drag = null;
  let preview = null, wallChain = null, hover = null, poly = [], linkSrc = null, sideTab = 'props', hl = null;
  let wallEp = 0.2, listGroup = 'piece', listQ = '';
  let { circuits, longueurs } = analyse(p);
  const pointers = new Map();
  const snapshot = () => JSON.stringify({ rooms: p.rooms, items: p.items, walls: p.walls, openings: p.openings, circuits: p.circuits, diffs: p.diffs, extras: p.extras });
  const hist = [snapshot()];
  let hi = 0;

  const snap = (v, st) => Math.round(Math.round(v / st) * st * 1000) / 1000;
  const toWorld = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left - tx) / k / S, y: (e.clientY - r.top - ty) / k / S }; };
  const byId = (arr, id) => arr.find((x) => x.id === id);
  const hidden = () => new Set(p.hidden);

  /** Accroche : extrémités de murs et angles de pièces, puis équerre par rapport au point précédent, puis grille. */
  const snapPoint = (w, from = null, grid = 0.05) => {
    const tol = 0.25 / Math.max(k, 0.5);
    let best = null, bd = tol;
    for (const wl of p.walls) for (const q of [{ x: wl.x1, y: wl.y1 }, { x: wl.x2, y: wl.y2 }]) { const d = Math.hypot(q.x - w.x, q.y - w.y); if (d < bd) { bd = d; best = q; } }
    for (const r of p.rooms) for (const q of r.pts) { const d = Math.hypot(q.x - w.x, q.y - w.y); if (d < bd) { bd = d; best = q; } }
    if (best) return { ...best, snapped: true };
    let x = snap(w.x, grid), y = snap(w.y, grid);
    if (from) {
      const dx = Math.abs(w.x - from.x), dy = Math.abs(w.y - from.y);
      if (dx < dy * 0.15) x = from.x; else if (dy < dx * 0.15) y = from.y;
    }
    return { x, y };
  };

  const draw = () => {
    world.setAttribute('transform', `translate(${tx},${ty}) scale(${k})`);
    const b = planBounds(p, 4);
    const polyPreview = poly.length ? [...poly, hover || poly[poly.length - 1]] : null;
    const wallPreview = wallChain && hover ? { a: wallChain.a, b: hover, ep: wallEp } : null;
    world.innerHTML = planContent(p, { colors: circuitColors(circuits), selected: sel, preview, bounds: b, wallPreview, polyPreview, linkSource: linkSrc });
    if (hl) {
      const c = circuits.find((x) => x.id === hl);
      const keep = new Set(c?.items || []);
      $$('[data-item]', world).forEach((g) => g.classList.toggle('dim', !keep.has(g.dataset.item)));
    }
  };
  const drawLegend = () => {
    legend.innerHTML = circuits.length ? `<h3 class="leg-title">Circuits <span class="muted small">(touchez pour isoler un circuit sur le plan)</span></h3>${legendHTML(circuits, longueurs, true)}` : '';
    $$('[data-hl]', legend).forEach((b) => b.classList.toggle('on', b.dataset.hl === hl));
  };
  const commit = (record = true) => {
    ({ circuits, longueurs } = analyse(p));
    p.updatedAt = Date.now(); save();
    if (record) { hist.splice(hi + 1); hist.push(snapshot()); if (hist.length > 150) hist.shift(); hi = hist.length - 1; }
    draw(); drawSide(); drawLegend();
  };
  const restore = (i) => { hi = i; Object.assign(p, JSON.parse(hist[i])); sel = null; commit(false); };

  const fit = () => {
    const r = svg.getBoundingClientRect();
    const b = planBounds(p, 0.6);
    const w = (b.x1 - b.x0) * S, h = (b.y1 - b.y0) * S;
    k = Math.max(0.2, Math.min(3, Math.min(r.width / w, r.height / h)));
    tx = -b.x0 * S * k + (r.width - w * k) / 2;
    ty = -b.y0 * S * k + (r.height - h * k) / 2;
    draw();
  };
  const zoomAt = (cx, cy, f) => {
    const r = svg.getBoundingClientRect();
    const nk = Math.max(0.2, Math.min(6, k * f));
    const wx = (cx - r.left - tx) / k, wy = (cy - r.top - ty) / k;
    tx = cx - r.left - wx * nk; ty = cy - r.top - wy * nk; k = nk;
    draw();
  };
  const centerOn = (x, y) => { const r = svg.getBoundingClientRect(); tx = r.width / 2 - x * S * k; ty = r.height / 2 - y * S * k; draw(); };

  // ---- Palette rangée par catégories + recherche
  const toolButton = (t) => {
    const isArchi = ARCHI_TOOLS[t];
    const label = isArchi ? ARCHI_TOOLS[t] : TYPES[t].short || TYPES[t].label;
    return `<button class="tool ${tool === t ? 'on' : ''}" data-tool="${t}" title="${esc(isArchi ? label : TYPES[t].label)}">${isArchi ? archiSVG(t) : symSVG(t)}<span>${esc(label)}</span></button>`;
  };
  const drawPalette = () => {
    const q = $('[data-palsearch]', root).value.trim();
    const tools = q
      ? [...Object.keys(ARCHI_TOOLS).filter((t) => matches(ARCHI_TOOLS[t], q)), ...Object.keys(TYPES).filter((t) => matches(`${TYPES[t].label} ${TYPES[t].short}`, q))]
      : PALETTE.find(([c]) => c === cat)[2];
    palette.innerHTML = tools.map(toolButton).join('') || '<span class="muted small">Aucun symbole.</span>';
    $$('[data-cat]', root).forEach((b) => b.classList.toggle('on', !q && b.dataset.cat === cat));
  };
  const drawOpts = () => {
    if (tool === 'mur') optsEl.innerHTML = `Épaisseur : ${EPAISSEURS.map((e) => `<button class="chip ${wallEp === e ? 'on' : ''}" data-ep="${e}">${fmtNum(e * 100)} cm</button>`).join('')}`;
    else if (OPENINGS[tool]) optsEl.innerHTML = `${OPENINGS[tool].label} de ${fmtNum(OPENINGS[tool].largeur * 100)} cm : touchez un mur pour la placer.`;
    else if (linkSrc && tool === 'link') optsEl.innerHTML = `Commande choisie : <b>${esc(TYPES[byId(p.items, linkSrc)?.type]?.label || '')}</b> · <button class="link" data-endlink>Terminer</button>`;
    else optsEl.innerHTML = '';
    optsEl.hidden = !optsEl.innerHTML;
  };
  const endChain = () => { wallChain = null; hover = null; };
  const closePoly = () => {
    if (poly.length >= 3) {
      const r = { id: uid(), nom: `Pièce ${p.rooms.length + 1}`, type: 'autre', pts: poly.map((q) => ({ x: q.x, y: q.y })) };
      p.rooms.push(r); sel = { kind: 'room', id: r.id };
      poly = []; hover = null; setTool('select'); sideTab = 'props'; commit();
      return true;
    }
    poly = []; hover = null; draw();
    return false;
  };
  const setTool = (t) => {
    if (tool === 'mur' && t !== 'mur') endChain();
    if (tool === 'poly' && t !== 'poly') { poly = []; hover = null; }
    if (t !== 'link') linkSrc = null;
    tool = t;
    $$('[data-tool]', root).forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    svg.dataset.mode = TYPES[t] || OPENINGS[t] || ['mur', 'piece', 'poly', 'link'].includes(t) ? 'draw' : 'select';
    hint.textContent = HINTS[t] || (OPENINGS[t] ? `Touchez un mur pour poser : ${OPENINGS[t].label}.` : `Touchez le plan pour poser : ${TYPES[t].label}. Touchez plusieurs fois pour en poser plusieurs.`);
    drawOpts(); draw();
  };

  // ---- Panneau latéral
  const circuitOf = (it) => circuits.find((c) => c.items.includes(it.id));
  const itemName = (it) => it.label || TYPES[it.type]?.label || it.type;
  function drawSide() {
    $$('[data-side]', root).forEach((b) => b.classList.toggle('on', b.dataset.side === sideTab));
    if (sideTab === 'list') return drawList();
    if (sideTab === 'layers') return drawLayers();
    const it = sel?.kind === 'item' && byId(p.items, sel.id);
    const r = sel?.kind === 'room' && byId(p.rooms, sel.id);
    const w = sel?.kind === 'wall' && byId(p.walls, sel.id);
    const o = sel?.kind === 'opening' && byId(p.openings, sel.id);
    if (it) {
      const t = TYPES[it.type];
      const c = circuitOf(it);
      const room = roomOf(p, it);
      const cmdBy = p.items.filter((x) => (x.cibles || []).includes(it.id));
      side.innerHTML = `<div class="pp-head"><span style="color:${c ? colorOf(circuits, c) : '#374151'}">${symSVG(it.type)}</span><strong>${esc(t.label)}</strong></div>
        <p class="small">Pièce : <b>${esc(room?.nom || 'hors pièce')}</b></p>
        <label class="field">Repère / texte sur le plan<input data-ip="label" value="${esc(it.label || '')}" placeholder="${t.custom ? 'Nom de l’appareil' : 'facultatif'}"></label>
        ${isPowered(it.type) ? `<label class="field">Circuit<select data-ipc>
          <option value="">Automatique${!it.circuitId && c ? ` – ${esc(etiquette(c))}` : ''}</option>
          ${p.circuits.map((x) => opt(x.id, etiquette(x), it.circuitId)).join('')}
          <option value="__new">+ Nouveau circuit…</option></select></label>
          ${c ? `<p class="small" style="color:${colorOf(circuits, c)}">● ${fmtNum(c.section)} mm² · ${c.calibre} A · ${c.items.length} point(s)</p>` : ''}` : ''}
        ${t.custom ? `<div class="grid2 tight">
          <label class="field">Section<select data-ipn="section">${[1.5, 2.5, 4, 6, 10].map((s) => opt(s, fmtNum(s) + ' mm²', it.section || 2.5)).join('')}</select></label>
          <label class="field">Disjoncteur<select data-ipn="calibre">${[2, 10, 16, 20, 25, 32, 40].map((s) => opt(s, s + ' A', it.calibre || 20)).join('')}</select></label></div>
          <label class="check"><input type="checkbox" data-ipb="typeA" ${it.typeA ? 'checked' : ''}> Différentiel type A</label>` : ''}
        ${['chauffage'].includes(t.cat) ? `<label class="field">Puissance (W)<input data-ipn="puissance" inputmode="numeric" value="${it.puissance || t.puissance}"></label>` : ''}
        ${isCommand(it.type) ? `<div class="small"><b>Pilote :</b> ${(it.cibles || []).map((id) => byId(p.items, id)).filter(Boolean).map((x) => `<span class="pill">${esc(itemName(x))} <small>${esc(roomOf(p, x)?.nom || '')}</small><button data-unlink="${x.id}" title="Défaire">×</button></span>`).join('') || '<span class="muted">rien</span>'}</div>
          <button class="btn" data-act="linkfrom">Relier à un récepteur</button>` : ''}
        ${cmdBy.length ? `<div class="small"><b>Commandé par :</b> ${cmdBy.map((x) => `<span class="pill">${esc(itemName(x))}<button data-unlinkfrom="${x.id}" title="Défaire">×</button></span>`).join('')}</div>` : ''}
        <div class="chips"><button class="btn" data-act="rot" title="Pivoter de 90°">⟳ Pivoter</button><button class="btn" data-act="dup">${icon('copy')} Dupliquer</button><button class="btn ghost danger" data-act="del">${icon('trash')}</button></div>`;
    } else if (w) {
      side.innerHTML = `<div class="pp-head"><strong>Mur</strong></div>
        <div class="grid2 tight"><label class="field">Longueur (m)<input data-wl inputmode="decimal" value="${fmtNum(wallLength(w), 2)}"></label>
          <label class="field">Épaisseur<select data-wep>${EPAISSEURS.map((e) => opt(e, fmtNum(e * 100) + ' cm', w.ep)).join('')}</select></label></div>
        <p class="small muted">${p.openings.filter((x) => x.wallId === w.id).length} ouverture(s). Glissez les ronds orange pour déplacer les extrémités.</p>
        <div class="chips"><button class="btn" data-act="addporte">+ Porte</button><button class="btn" data-act="addfen">+ Fenêtre</button><button class="btn ghost danger" data-act="del">${icon('trash')}</button></div>`;
    } else if (o) {
      side.innerHTML = `<div class="pp-head"><strong>${esc(OPENINGS[o.type].label)}</strong></div>
        <label class="field">Type<select data-ot>${Object.entries(OPENINGS).map(([kk, v]) => opt(kk, v.label, o.type)).join('')}</select></label>
        <label class="field">Largeur (cm)<input data-ow inputmode="numeric" value="${Math.round(o.largeur * 100)}"></label>
        <div class="chips"><button class="btn" data-act="flip">Inverser la charnière</button><button class="btn" data-act="side">Inverser le sens</button><button class="btn ghost danger" data-act="del">${icon('trash')}</button></div>
        <p class="small muted">Glissez l’ouverture le long du mur pour la déplacer.</p>`;
    } else if (r) {
      const b = bbox(r.pts);
      const rect = r.pts.length === 4 && r.pts.every((q) => (q.x === b.x0 || q.x === b.x1) && (q.y === b.y0 || q.y === b.y1));
      side.innerHTML = `<div class="pp-head"><strong>Pièce</strong></div>
        <label class="field">Nom<input data-rp="nom" value="${esc(r.nom)}"></label>
        <label class="field">Type<select data-rp="type">${Object.entries(ROOM_TYPES).map(([kk, v]) => opt(kk, v, r.type)).join('')}</select></label>
        ${rect ? `<div class="grid2 tight"><label class="field">Largeur (m)<input data-rd="w" inputmode="decimal" value="${fmtNum(b.x1 - b.x0, 2)}"></label>
          <label class="field">Longueur (m)<input data-rd="h" inputmode="decimal" value="${fmtNum(b.y1 - b.y0, 2)}"></label></div>` : ''}
        <p class="small">Surface <b>${fmtNum(roomArea(r), 2)} m²</b> · périmètre ${fmtNum(polyPerimeter(r.pts), 2)} m · ${r.pts.length} angles<br>${p.items.filter((i) => roomOf(p, i)?.id === r.id).length} symbole(s)</p>
        <p class="small muted">Glissez les carrés orange pour modifier la forme.</p>
        <div class="chips"><button class="btn" data-act="roomwalls">Créer ses murs</button><button class="btn ghost danger" data-act="del">${icon('trash')}</button></div>`;
    } else {
      const pts = p.items.filter((i) => TYPES[i.type]?.ouvrage).length;
      side.innerHTML = `<div class="pp-head"><strong>Projet</strong></div>
        <label class="field">Client<select data-pp="clientId"><option value="">—</option>${db().clients.map((c) => opt(c.id, clientName(c.id), p.clientId)).join('')}</select></label>
        <label class="field">Adresse du chantier<input data-pp="adresse" value="${esc(p.adresse || '')}"></label>
        <p class="small">${p.rooms.length} pièce(s) · <b>${fmtNum(surfaceHabitable(p), 1)} m²</b> · ${p.walls.length} mur(s) · ${p.openings.length} ouverture(s)<br>${pts} point(s) · ${circuits.length} circuit(s)</p>
        <div class="chips">
          ${p.rooms.length ? '<button class="btn" data-act="allwalls">Murs depuis les pièces</button>' : ''}
          ${p.items.some((x) => isCommand(x.type)) ? '<button class="btn" data-act="autolink">Relier les commandes</button>' : ''}
          ${!p.rooms.length && !p.walls.length ? '<button class="btn" data-act="exemple">Charger l’exemple T3</button>' : ''}
        </div>
        <p class="muted small">1. <b>Architecture</b> : murs, pièces, portes et fenêtres (ou dessinez les pièces puis « Murs depuis les pièces »).<br>2. Posez l’installation, catégorie par catégorie.<br>3. <b>Relier</b> : commande → récepteurs (pointillés).<br>4. Placez le tableau (TE), puis onglets Tableau et Unifilaire.</p>`;
    }
  }

  function drawList() {
    const groups = new Map();
    const keyOf = (it) => listGroup === 'piece' ? (roomOf(p, it)?.nom || 'Hors pièce')
      : listGroup === 'circuit' ? (circuitOf(it) ? etiquette(circuitOf(it)) : 'Sans circuit (commandes, communication…)')
      : PALETTE.find(([, , ts]) => ts.includes(it.type))?.[1] || 'Divers';
    const items = p.items.filter((it) => !listQ || matches(`${itemName(it)} ${roomOf(p, it)?.nom || ''}`, listQ));
    for (const it of items) { const key = keyOf(it); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(it); }
    const order = listGroup === 'piece' ? [...p.rooms.map((r) => r.nom), 'Hors pièce'] : listGroup === 'circuit' ? circuits.map(etiquette) : PALETTE.map((x) => x[1]);
    const keys = [...groups.keys()].sort((a, b) => ((order.indexOf(a) + 1) || 999) - ((order.indexOf(b) + 1) || 999));
    side.innerHTML = `<div class="list-tools"><select data-lg>${opt('piece', 'Par pièce', listGroup)}${opt('circuit', 'Par circuit', listGroup)}${opt('type', 'Par catégorie', listGroup)}</select>
      <input type="search" data-lq placeholder="Filtrer…" value="${esc(listQ)}"></div>
      <div class="elist">${keys.map((key) => {
        const its = groups.get(key).sort((a, b) => itemName(a).localeCompare(itemName(b), 'fr'));
        return `<details open><summary>${esc(key)} <span class="muted">${its.length}</span></summary>${its.map((it) => {
          const c = circuitOf(it);
          return `<button class="erow ${sel?.id === it.id ? 'on' : ''}" data-goto="${it.id}"><span style="color:${c ? colorOf(circuits, c) : '#374151'}">${symSVG(it.type)}</span><span>${esc(itemName(it))}${listGroup !== 'piece' ? `<small class="muted"> · ${esc(roomOf(p, it)?.nom || '')}</small>` : ''}</span></button>`;
        }).join('')}</details>`;
      }).join('') || '<p class="muted small">Aucun élément.</p>'}</div>`;
  }

  function drawLayers() {
    const h = hidden();
    const count = (key) => key === 'archi' ? p.walls.length + p.openings.length : key === 'cotes' ? p.walls.length : key === 'pieces' ? p.rooms.length
      : key === 'liaisons' ? p.items.reduce((s, x) => s + (x.cibles?.length || 0), 0) : p.items.filter((x) => itemLayer(x.type) === key).length;
    side.innerHTML = `<div class="layers">${LAYERS.map(([key, label]) => `<label class="layer"><input type="checkbox" data-layer="${key}" ${h.has(key) ? '' : 'checked'}><span>${esc(label)}</span><small class="muted">${count(key)}</small></label>`).join('')}</div>
      <div class="chips"><button class="btn" data-layers="all">Tout afficher</button><button class="btn" data-layers="archi">Archi seule</button><button class="btn" data-layers="elec">Électricité seule</button></div>
      <p class="muted small">Un calque masqué n’est ni affiché ni sélectionnable, ni imprimé.</p>`;
  }

  // ---- Événements du panneau
  side.addEventListener('input', (e) => {
    const el = e.target;
    const it = sel?.kind === 'item' && byId(p.items, sel.id);
    if (el.dataset.ip !== undefined && it) { it[el.dataset.ip] = el.value; draw(); save(); }
    if (el.dataset.ipn && it && el.tagName === 'INPUT') { it[el.dataset.ipn] = num(el.value); }
    if (el.dataset.rp) { const r = byId(p.rooms, sel.id); r[el.dataset.rp] = el.value; draw(); }
    if (el.dataset.pp) { p[el.dataset.pp] = el.value; save(); }
    if (el.dataset.lq !== undefined) { listQ = el.value; drawList(); const q = $('[data-lq]', side); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  });
  side.addEventListener('change', (e) => {
    const el = e.target;
    const it = sel?.kind === 'item' && byId(p.items, sel.id);
    if (el.dataset.ipc !== undefined && it) {
      if (el.value === '__new') {
        const c = circuitOf(it);
        const nom = prompt('Nom du nouveau circuit :', `${TYPES[it.type].label} ${roomOf(p, it)?.nom || ''}`.trim());
        if (!nom) return drawSide();
        const spec = c || TYPES[it.type].circuit || { section: 2.5, calibre: 20 };
        const nc = { id: uid(), nom, cat: TYPES[it.type].cat, section: spec.section, calibre: spec.calibre, typeA: !!spec.typeA, type: TYPES[it.type].cat === 'special' ? it.type : undefined };
        p.circuits.push(nc); it.circuitId = nc.id;
      } else if (el.value) it.circuitId = el.value; else delete it.circuitId;
      return commit();
    }
    if (el.dataset.ipn && it) { it[el.dataset.ipn] = num(el.value); return commit(); }
    if (el.dataset.ipb && it) { it[el.dataset.ipb] = el.checked; return commit(); }
    if (el.dataset.ip !== undefined) return commit();
    if (el.dataset.rp) {
      const r = byId(p.rooms, sel.id);
      if (el.dataset.rp === 'type') {
        const def = /^Pièce \d+$/.test(r.nom) || Object.values(ROOM_TYPES).some((v) => r.nom.startsWith(v));
        if (def) {
          const base = ROOM_TYPES[r.type];
          const same = p.rooms.filter((x) => x !== r && x.nom.startsWith(base)).length;
          r.nom = same ? `${base} ${same + 1}` : base;
        }
      }
      return commit();
    }
    if (el.dataset.rd) {
      const r = byId(p.rooms, sel.id), b = bbox(r.pts), v = num(el.value);
      if (v >= 0.3) r.pts = el.dataset.rd === 'w' ? rectPts(b.x0, b.y0, v, b.y1 - b.y0) : rectPts(b.x0, b.y0, b.x1 - b.x0, v);
      return commit();
    }
    if (el.dataset.wl !== undefined) {
      const w = byId(p.walls, sel.id), { u } = wallFrame(w), L = num(el.value);
      if (L > 0.1) { w.x2 = round2(w.x1 + u.x * L); w.y2 = round2(w.y1 + u.y * L); }
      return commit();
    }
    if (el.dataset.wep !== undefined) { byId(p.walls, sel.id).ep = num(el.value); return commit(); }
    if (el.dataset.ot !== undefined) { byId(p.openings, sel.id).type = el.value; return commit(); }
    if (el.dataset.ow !== undefined) { const v = num(el.value) / 100; if (v >= 0.3) byId(p.openings, sel.id).largeur = v; return commit(); }
    if (el.dataset.lg !== undefined) { listGroup = el.value; drawList(); }
    if (el.dataset.layer) {
      const h = hidden();
      el.checked ? h.delete(el.dataset.layer) : h.add(el.dataset.layer);
      p.hidden = [...h]; sel = null; save(); draw();
    }
  });
  side.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const it = sel?.kind === 'item' && byId(p.items, sel.id);
    if (b.dataset.goto) {
      const x = byId(p.items, b.dataset.goto);
      sel = { kind: 'item', id: x.id }; centerOn(x.x, x.y); drawList();
      return;
    }
    if (b.dataset.unlink && it) { it.cibles = it.cibles.filter((x) => x !== b.dataset.unlink); return commit(); }
    if (b.dataset.unlinkfrom && it) { const c = byId(p.items, b.dataset.unlinkfrom); c.cibles = c.cibles.filter((x) => x !== it.id); return commit(); }
    if (b.dataset.layers) {
      const all = LAYERS.map((l) => l[0]);
      p.hidden = b.dataset.layers === 'all' ? [] : b.dataset.layers === 'archi' ? all.filter((l) => !['archi', 'cotes', 'pieces'].includes(l)) : ['cotes'];
      save(); draw(); drawLayers(); return;
    }
    const act = b.dataset.act;
    if (!act) return;
    if (act === 'del') return removeSelection();
    if (act === 'rot' && it) { it.rot = ((it.rot || 0) + 90) % 360; return commit(); }
    if (act === 'dup' && it) {
      const copy = { ...structuredClone(it), id: uid(), x: round2(it.x + 0.4) };
      delete copy.cibles;
      p.items.push(copy); sel = { kind: 'item', id: copy.id }; return commit();
    }
    if (act === 'linkfrom' && it) { setTool('link'); linkSrc = it.id; drawOpts(); draw(); return; }
    if (act === 'flip' || act === 'side') { const o = byId(p.openings, sel.id); o[act] = !o[act]; return commit(); }
    if (act === 'addporte' || act === 'addfen') {
      const w = byId(p.walls, sel.id);
      const type = act === 'addporte' ? 'porte' : 'fenetre';
      const o = { id: uid(), type, wallId: w.id, t: 0.5, largeur: OPENINGS[type].largeur };
      p.openings.push(o); sel = { kind: 'opening', id: o.id }; return commit();
    }
    if (act === 'roomwalls') { addRoomWalls(byId(p.rooms, sel.id)); return commit(); }
    if (act === 'allwalls') {
      if (p.walls.length && !confirm('Remplacer tous les murs par ceux calculés depuis les pièces ? Les portes et fenêtres seront supprimées.')) return;
      p.walls = wallsFromRooms(p.rooms, { makeId: uid }); p.openings = [];
      toast(`${p.walls.length} murs créés`); return commit();
    }
    if (act === 'autolink') { const n = autoLink(p); toast(`${n} commande(s) reliée(s)`); return commit(); }
    if (act === 'exemple') { Object.assign(p, exempleT3()); commit(); fit(); }
  });
  $$('[data-side]', root).forEach((b) => b.addEventListener('click', () => { sideTab = b.dataset.side; drawSide(); }));

  function addRoomWalls(r) {
    const all = wallsFromRooms(p.rooms, { makeId: uid });
    const onRoom = (w) => r.pts.some((a, i) => {
      const bpt = r.pts[(i + 1) % r.pts.length];
      return projectOnSegment({ x: w.x1, y: w.y1 }, a, bpt).d < 0.01 && projectOnSegment({ x: w.x2, y: w.y2 }, a, bpt).d < 0.01;
    });
    const covered = (w) => p.walls.some((x) => {
      const A = { x: x.x1, y: x.y1 }, B = { x: x.x2, y: x.y2 };
      return projectOnSegment({ x: w.x1, y: w.y1 }, A, B).d < 0.02 && projectOnSegment({ x: w.x2, y: w.y2 }, A, B).d < 0.02;
    });
    const add = all.filter((w) => onRoom(w) && !covered(w));
    p.walls.push(...add);
    toast(add.length ? `${add.length} mur(s) ajouté(s)` : 'Les murs existent déjà');
  }

  function removeSelection() {
    if (!sel) return;
    if (sel.kind === 'item') {
      p.items = p.items.filter((i) => i.id !== sel.id);
      for (const x of p.items) if (x.cibles) x.cibles = x.cibles.filter((id) => id !== sel.id);
    } else if (sel.kind === 'wall') {
      p.walls = p.walls.filter((w) => w.id !== sel.id);
      p.openings = p.openings.filter((o) => o.wallId !== sel.id);
    } else if (sel.kind === 'opening') p.openings = p.openings.filter((o) => o.id !== sel.id);
    else {
      const inside = p.items.filter((i) => roomOf(p, i)?.id === sel.id);
      if (inside.length && !confirm(`Supprimer la pièce et ses ${inside.length} symbole(s) ?\n(Annuler = supprimer seulement la pièce)`)) {
        p.rooms = p.rooms.filter((r) => r.id !== sel.id);
      } else {
        const ids = new Set(inside.map((i) => i.id));
        p.items = p.items.filter((i) => !ids.has(i.id));
        p.rooms = p.rooms.filter((r) => r.id !== sel.id);
      }
    }
    sel = null; commit();
  }

  // ---- Interactions sur le plan
  const connectedEnds = (pt, exceptId) => {
    const out = [];
    for (const w of p.walls) {
      if (w.id === exceptId) continue;
      if (Math.hypot(w.x1 - pt.x, w.y1 - pt.y) < 1e-6) out.push([w, 1]);
      if (Math.hypot(w.x2 - pt.x, w.y2 - pt.y) < 1e-6) out.push([w, 2]);
    }
    return out;
  };
  const setEnd = (w, end, pt) => { if (end === 1) { w.x1 = pt.x; w.y1 = pt.y; } else { w.x2 = pt.x; w.y2 = pt.y; } };

  svg.addEventListener('pointerdown', (e) => {
    if (e.button === 2) return;
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), k0: k, tx0: tx, ty0: ty, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      preview = null;
      return;
    }
    const w = toWorld(e);
    const itEl = e.target.closest('[data-item]');

    if (TYPES[tool]) {
      if (tool === 'tableau') p.items = p.items.filter((i) => i.type !== 'tableau');
      const it = { id: uid(), type: tool, x: snap(w.x, 0.05), y: snap(w.y, 0.05) };
      if (TYPES[tool].puissance) it.puissance = TYPES[tool].puissance;
      if (TYPES[tool].custom) { it.label = prompt('Nom de l’appareil :', 'Appareil') || 'Appareil'; it.section = 2.5; it.calibre = 20; }
      p.items.push(it);
      sel = { kind: 'item', id: it.id }; sideTab = 'props';
      commit();
      drag = { kind: 'item', it, dx: 0, dy: 0, moved: false };
      return;
    }
    if (OPENINGS[tool]) {
      const n = nearestWall(p.walls, w, 0.6);
      if (!n) { toast('Touchez un mur'); drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx0: tx, ty0: ty }; return; }
      const o = { id: uid(), type: tool, wallId: n.wall.id, t: n.t, largeur: OPENINGS[tool].largeur };
      p.openings.push(o); sel = { kind: 'opening', id: o.id }; sideTab = 'props';
      commit();
      drag = { kind: 'opening', o, moved: false };
      return;
    }
    if (tool === 'mur') {
      const pt = snapPoint(w, wallChain?.a);
      if (!wallChain) { wallChain = { a: pt, start: pt }; hover = pt; draw(); return; }
      if (Math.hypot(pt.x - wallChain.a.x, pt.y - wallChain.a.y) < 0.05) { endChain(); draw(); return; }
      p.walls.push({ id: uid(), x1: wallChain.a.x, y1: wallChain.a.y, x2: pt.x, y2: pt.y, ep: wallEp });
      const closed = Math.hypot(pt.x - wallChain.start.x, pt.y - wallChain.start.y) < 0.01;
      wallChain = closed ? null : { a: pt, start: wallChain.start };
      if (closed) hover = null;
      commit();
      return;
    }
    if (tool === 'poly') {
      const pt = snapPoint(w, poly[poly.length - 1], 0.05);
      if (poly.length >= 3 && Math.hypot(pt.x - poly[0].x, pt.y - poly[0].y) < 0.3) { closePoly(); return; }
      poly.push(pt); hover = pt; draw();
      return;
    }
    if (tool === 'piece') {
      const s0 = snapPoint(w, null, 0.25);
      drag = { kind: 'newroom', x0: s0.x, y0: s0.y };
      preview = { x: s0.x, y: s0.y, w: 0, h: 0 };
      return;
    }
    if (tool === 'link') {
      const it = itEl && byId(p.items, itEl.dataset.item);
      if (!it) { linkSrc = null; drawOpts(); draw(); drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx0: tx, ty0: ty }; return; }
      if (isCommand(it.type)) { linkSrc = it.id; sel = { kind: 'item', id: it.id }; drawOpts(); draw(); drawSide(); return; }
      if (!linkSrc) { toast('Touchez d’abord une commande (interrupteur, poussoir…)'); return; }
      if (!isReceiver(it.type) && !confirm(`${TYPES[it.type].label} n’est pas un récepteur habituel. Relier quand même ?`)) return;
      const src = byId(p.items, linkSrc);
      src.cibles ||= [];
      src.cibles = src.cibles.includes(it.id) ? src.cibles.filter((x) => x !== it.id) : [...src.cibles, it.id];
      commit();
      return;
    }

    // Sélection
    const vx = e.target.closest('[data-vertex]'), we = e.target.closest('[data-wend]');
    const opEl = e.target.closest('[data-opening]'), wEl = e.target.closest('[data-wall]'), rEl = e.target.closest('[data-room]');
    if (vx) {
      const [rid, i] = vx.dataset.vertex.split(':');
      drag = { kind: 'vertex', r: byId(p.rooms, rid), i: +i };
    } else if (we) {
      const [wid, end] = we.dataset.wend.split(':');
      const wall = byId(p.walls, wid);
      const pt = end === '1' ? { x: wall.x1, y: wall.y1 } : { x: wall.x2, y: wall.y2 };
      drag = { kind: 'wend', w: wall, end: +end, other: end === '1' ? { x: wall.x2, y: wall.y2 } : { x: wall.x1, y: wall.y1 }, linked: connectedEnds(pt, wid) };
    } else if (itEl) {
      const it = byId(p.items, itEl.dataset.item);
      sel = { kind: 'item', id: it.id };
      drag = { kind: 'item', it, dx: it.x - w.x, dy: it.y - w.y, moved: false };
    } else if (opEl) {
      sel = { kind: 'opening', id: opEl.dataset.opening };
      drag = { kind: 'opening', o: byId(p.openings, sel.id), moved: false };
    } else if (wEl) {
      const wall = byId(p.walls, wEl.dataset.wall);
      sel = { kind: 'wall', id: wall.id };
      drag = { kind: 'wall', w: wall, start: w, o: { ...wall }, l1: connectedEnds({ x: wall.x1, y: wall.y1 }, wall.id), l2: connectedEnds({ x: wall.x2, y: wall.y2 }, wall.id) };
    } else if (rEl) {
      const r = byId(p.rooms, rEl.dataset.room);
      sel = { kind: 'room', id: r.id };
      drag = { kind: 'room', r, start: w, pts0: r.pts.map((q) => ({ ...q })), items: p.items.filter((i) => roomOf(p, i)?.id === r.id).map((i) => ({ i, x: i.x, y: i.y })) };
    } else {
      sel = null;
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx0: tx, ty0: ty };
    }
    if (sel) sideTab = 'props';
    draw(); drawSide();
  });

  svg.addEventListener('pointermove', (e) => {
    if ((tool === 'mur' && wallChain) || (tool === 'poly' && poly.length)) {
      if (!drag || drag.kind !== 'pinch') {
        hover = snapPoint(toWorld(e), tool === 'mur' ? wallChain.a : poly[poly.length - 1]);
        if (!pointers.size) { draw(); return; }
      }
    }
    if (!pointers.has(e.pointerId) || !drag) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.kind === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const r = svg.getBoundingClientRect();
      const nk = Math.max(0.2, Math.min(6, drag.k0 * Math.hypot(a.x - b.x, a.y - b.y) / drag.d0));
      const wx = (drag.cx - r.left - drag.tx0) / drag.k0, wy = (drag.cy - r.top - drag.ty0) / drag.k0;
      k = nk; tx = (a.x + b.x) / 2 - r.left - wx * nk; ty = (a.y + b.y) / 2 - r.top - wy * nk;
      draw(); return;
    }
    const w = toWorld(e);
    switch (drag.kind) {
      case 'item': drag.it.x = snap(w.x + drag.dx, 0.05); drag.it.y = snap(w.y + drag.dy, 0.05); drag.moved = true; break;
      case 'opening': {
        const wall = byId(p.walls, drag.o.wallId);
        if (wall) { drag.o.t = projectOnSegment(w, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }).t; drag.moved = true; }
        break;
      }
      case 'wall': {
        const dx = snap(w.x - drag.start.x, 0.05), dy = snap(w.y - drag.start.y, 0.05);
        const n1 = { x: round2(drag.o.x1 + dx), y: round2(drag.o.y1 + dy) }, n2 = { x: round2(drag.o.x2 + dx), y: round2(drag.o.y2 + dy) };
        setEnd(drag.w, 1, n1); setEnd(drag.w, 2, n2);
        for (const [x, end] of drag.l1) setEnd(x, end, n1);
        for (const [x, end] of drag.l2) setEnd(x, end, n2);
        drag.moved = dx !== 0 || dy !== 0;
        break;
      }
      case 'wend': {
        const pt = snapPoint(w, drag.other);
        setEnd(drag.w, drag.end, pt);
        for (const [x, end] of drag.linked) setEnd(x, end, pt);
        drag.moved = true;
        break;
      }
      case 'vertex': {
        const prev = drag.r.pts[(drag.i - 1 + drag.r.pts.length) % drag.r.pts.length];
        const pt = snapPoint(w, prev, 0.05);
        drag.r.pts[drag.i] = { x: pt.x, y: pt.y };
        drag.moved = true;
        break;
      }
      case 'room': {
        const dx = snap(w.x - drag.start.x, 0.05), dy = snap(w.y - drag.start.y, 0.05);
        drag.r.pts = drag.pts0.map((q) => ({ x: round2(q.x + dx), y: round2(q.y + dy) }));
        for (const m of drag.items) { m.i.x = round2(m.x + dx); m.i.y = round2(m.y + dy); }
        drag.moved = dx !== 0 || dy !== 0;
        break;
      }
      case 'newroom': {
        const q = snapPoint(w, null, 0.25);
        preview = { x: Math.min(q.x, drag.x0), y: Math.min(q.y, drag.y0), w: Math.abs(q.x - drag.x0), h: Math.abs(q.y - drag.y0) };
        break;
      }
      case 'pan': tx = drag.tx0 + e.clientX - drag.sx; ty = drag.ty0 + e.clientY - drag.sy; break;
      default: break;
    }
    draw();
  });

  const end = (e) => {
    pointers.delete(e.pointerId);
    if (!drag) return;
    if (drag.kind === 'pinch') { if (pointers.size === 0) drag = null; return; }
    if (drag.kind === 'newroom') {
      if (preview && preview.w >= 0.5 && preview.h >= 0.5) {
        const r = { id: uid(), nom: `Pièce ${p.rooms.length + 1}`, type: 'autre', pts: rectPts(preview.x, preview.y, preview.w, preview.h) };
        p.rooms.push(r); sel = { kind: 'room', id: r.id }; sideTab = 'props';
        preview = null; setTool('select'); commit();
        $('[data-rp="type"]', side)?.focus();
      } else { preview = null; draw(); }
    } else if (drag.moved) commit();
    drag = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('dblclick', (e) => {
    if (tool === 'mur') { e.preventDefault(); endChain(); draw(); }
    if (tool === 'poly') { e.preventDefault(); poly.pop(); closePoly(); }
  });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  svg.addEventListener('contextmenu', (e) => e.preventDefault());

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tool]');
    if (t) return setTool(t.dataset.tool);
    const c = e.target.closest('[data-cat]');
    if (c) { cat = c.dataset.cat; $('[data-palsearch]', root).value = ''; drawPalette(); return; }
    const ep = e.target.closest('[data-ep]');
    if (ep) { wallEp = num(ep.dataset.ep); drawOpts(); return; }
    if (e.target.closest('[data-endlink]')) { linkSrc = null; setTool('select'); return; }
    const h = e.target.closest('[data-hl]');
    if (h) { hl = hl === h.dataset.hl ? null : h.dataset.hl; draw(); drawLegend(); }
  });
  $('[data-palsearch]', root).addEventListener('input', drawPalette);
  $$('[data-z]', root).forEach((b) => b.addEventListener('click', () => {
    const r = svg.getBoundingClientRect();
    const z = b.dataset.z;
    if (z === 'in') zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1.25);
    if (z === 'out') zoomAt(r.left + r.width / 2, r.top + r.height / 2, 0.8);
    if (z === 'fit') fit();
    if (z === 'undo' && hi > 0) restore(hi - 1);
    if (z === 'redo' && hi < hist.length - 1) restore(hi + 1);
  }));

  const onKey = (e) => {
    if (!root.isConnected) return document.removeEventListener('keydown', onKey);
    if (e.target.closest('input, textarea, select')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); removeSelection(); }
    if (e.key === 'Enter' && tool === 'poly') closePoly();
    if (e.key === 'Enter' && tool === 'mur') { endChain(); draw(); }
    if (e.key === 'Escape') {
      if (tool === 'mur' && wallChain) { endChain(); draw(); return; }
      if (tool === 'poly' && poly.length) { poly = []; hover = null; draw(); return; }
      sel = null; setTool('select'); drawSide();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) { if (hi < hist.length - 1) restore(hi + 1); } else if (hi > 0) restore(hi - 1); }
  };
  document.addEventListener('keydown', onKey);

  drawPalette();
  setTool('select');
  drawSide(); drawLegend();
  requestAnimationFrame(fit);
}

// ---------------------------------------------------------------- Devis depuis le plan
const FIL = { 1.5: 'FIL-H07-15', 2.5: 'FIL-H07-25', 4: 'FIL-H07-4', 6: 'FIL-H07-6', 10: 'FIL-H07-10' };
const GAINE = { 1.5: 'GAI-ICTA-16', 2.5: 'GAI-ICTA-20', 4: 'GAI-ICTA-20', 6: 'GAI-ICTA-25', 10: 'GAI-ICTA-25', 16: 'GAI-ICTA-25' };
const MO_PAR_METRE = 0.05;

function genererDevis(p) {
  const { circuits, tab, longueurs, checks } = analyse(p);
  const pts = p.items.filter((i) => TYPES[i.type]?.ouvrage);
  if (!pts.length) return alert('Posez d’abord des symboles sur le plan.');
  const errs = checks.filter((c) => c.level === 'erreur').length;
  if (errs && !confirm(`${errs} point(s) non conforme(s) dans l’onglet Vérification. Générer le devis quand même ?`)) return;

  let d = p.devisId && db().devis.find((x) => x.id === p.devisId);
  if (d && !confirm(`Le devis ${d.numero} a déjà été généré pour ce projet.\n\nOK = remplacer ses lignes · Annuler = créer un nouveau devis`)) d = null;
  if (!d) { d = newDevis(p.clientId); p.devisId = d.id; }
  const s = db().settings;
  const art = (ref) => db().articles.find((x) => x.id === 'a-' + ref);
  const ouv = (id) => db().ouvrages.find((x) => x.id === id);
  const lignes = [];
  const titre = (t) => lignes.push({ id: uid(), type: 'titre', designation: t });
  const libre = (designation, unite, qte, pu, cout = 0, heures = 0) => lignes.push({ id: uid(), type: 'libre', designation, unite, qte, pu: round2(pu), cout, heures });
  const fromArt = (ref, qte, label) => {
    const a = art(ref);
    if (a) lignes.push({ ...lineFrom('article', a), qte });
    else libre(`${label || ref} (à chiffrer)`, 'u', qte, 0);
  };

  // 1. Points par pièce
  const parPiece = new Map();
  for (const it of pts) {
    const room = roomOf(p, it)?.nom || 'Autres';
    if (!parPiece.has(room)) parPiece.set(room, new Map());
    const m = parPiece.get(room);
    const key = it.type + '|' + (TYPES[it.type].custom ? it.label || '' : '');
    m.set(key, (m.get(key) || 0) + 1);
  }
  for (const r of [...new Set([...p.rooms.map((x) => x.nom), 'Autres'])]) {
    const m = parPiece.get(r);
    if (!m) continue;
    titre(r);
    for (const [key, n] of m) {
      const [type, label] = key.split('|');
      const t = TYPES[type], o = ouv(t.ouvrage);
      if (!o) { libre(t.label, 'u', n, 0); continue; }
      const l = lineFrom('ouvrage', o);
      l.qte = n;
      l.designation = o.nom.replace(' (hors câblage)', '');
      if (['o-p-pcs', 'o-p-sortie'].includes(o.id)) l.designation += ` – ${label || t.label}`;
      lignes.push(l);
    }
  }

  // 2. Câblage métré
  titre('Câblage des circuits (métré sur plan)');
  for (const c of circuits.filter((x) => longueurs.get(x.id) > 0)) {
    const fil = art(FIL[c.section]), gaine = art(GAINE[c.section]);
    const v = (fil ? 3 * vente(fil) : 0) + (gaine ? vente(gaine) : 0);
    const n = (fil ? 3 * articleNet(fil) : 0) + (gaine ? articleNet(gaine) : 0);
    libre(`Circuit « ${etiquette(c)} » : fil H07V-U 3 × ${fmtNum(c.section)} mm² sous conduit ICTA`, 'm', longueurs.get(c.id),
      v + MO_PAR_METRE * s.tauxHoraire, n + MO_PAR_METRE * s.coutHoraire, MO_PAR_METRE);
  }

  // 3. Tableau
  titre(`Tableau électrique (${tab.rows.length} rangée(s), ${circuits.length} circuits)`);
  fromArt(`COF-${Math.min(tab.rows.length, 4)}R`, 1, `Coffret ${tab.rows.length} rangées`);
  const count = (list, key) => list.reduce((m, x) => m.set(key(x), (m.get(key(x)) || 0) + 1), new Map());
  for (const [key, n] of count(tab.ids, (x) => `${x.calibre}-${x.type}`)) {
    const [cal, type] = key.split('-');
    fromArt(`ID-${cal}-${type}`, n, `Interrupteur différentiel ${cal} A 30 mA type ${type}`);
  }
  for (const [cal, n] of count(circuits, (c) => c.calibre)) fromArt(`DISJ-${cal}`, n, `Disjoncteur ${cal} A`);
  const hc = tab.aux.filter((x) => x.kind === 'hc').length, tl = tab.aux.filter((x) => x.kind === 'tl').length;
  if (hc) fromArt('CONTACT-HC', hc);
  if (tl) fromArt('TELERUPT', tl);
  for (const e of p.extras) e.kind === 'parafoudre' ? fromArt('PARAFOUDRE', 1) : libre(`${e.label} (à chiffrer)`, 'u', 1, 0);
  fromArt('PEIGNE-13', tab.rows.filter((r) => r.length).length);
  const hT = round2(1.5 + 0.2 * circuits.length);
  libre('Pose, raccordement et repérage du tableau', 'forfait', 1, hT * s.tauxHoraire, hT * s.coutHoraire, hT);
  libre('Mise en service, essais et autocontrôle de l’installation', 'forfait', 1, s.tauxHoraire, s.coutHoraire, 1);

  d.lignes = lignes;
  d.objet ||= `Installation électrique – ${p.nom}`;
  d.chantier ||= p.adresse || '';
  d.clientId ||= p.clientId;
  d.updatedAt = Date.now();
  saveNow();
  toast('Devis généré depuis le plan');
  location.hash = `#/devis/${d.id}`;
}

// Projets : plan de la maison, installation, tableau, schéma unifilaire, vérification, devis.
import { db, save, saveNow, clientName, newDevis, lineFrom, vente } from '../store.js';
import { articleNet } from '../pricing.js';
import { TYPES, PALETTE_GROUPS, glyph } from '../projet/symbols.js';
import { ROOM_TYPES, roomOf, roomArea, surfaceHabitable, autoCircuits, composeTableau, metre, verifier } from '../projet/model.js';
import { S, planContent, planBounds, planSVG, tableauSVG, unifilaireSVG, circuitColors, colorOf } from '../projet/render.js';
import { exempleT3 } from '../projet/exemple.js';
import { esc, eur, fmtNum, fmtDate, num, uid, today, toast, round2, $, $$ } from '../utils.js';
import { icon } from '../icons.js';

const SHORT = {
  pl: 'Point lum.', applique: 'Applique', spot: 'Spot', int: 'Inter.', vv: 'Va-et-vient', bp: 'Poussoir',
  pc: 'Prise', pc2: 'Prise ×2', rj45: 'RJ45', tv: 'TV', ll: 'Lave-linge', lv: 'Lave-vaiss.', sl: 'Sèche-linge',
  four: 'Four', cong: 'Congél.', plaque: 'Plaque', ce: 'Chauffe-eau', vmc: 'VMC', irve: 'Borne VE',
  rad: 'Radiateur', vr: 'Volet', daaf: 'Détecteur', tableau: 'Tableau',
};

const analyse = (p) => {
  const circuits = autoCircuits(p);
  const tab = composeTableau(p, circuits);
  return { circuits, tab, longueurs: metre(p, circuits), checks: verifier(p, circuits, tab) };
};

// ---------------------------------------------------------------- Liste
export function projetsView() {
  const list = db().projets;
  return {
    title: 'Plans',
    html: `
      <header class="head"><h1>Plans & installations</h1>
        <button class="btn primary" data-new>${icon('plus')} Nouveau projet</button></header>
      <p class="muted small">Dessinez la maison, posez prises et éclairages : circuits, tableau électrique, schéma unifilaire et devis sont générés automatiquement.</p>
      <div class="list">${list.map((p) => {
        const n = p.items.filter((i) => TYPES[i.type]?.ouvrage).length;
        return `<a class="row" href="#/projets/${p.id}"><div class="row-main"><strong>${esc(p.nom)}</strong>
          <div class="muted small">${esc(clientName(p.clientId))} · ${p.rooms.length} pièce(s) · ${n} point(s) · ${fmtNum(surfaceHabitable(p), 0)} m²</div></div>
          <div class="row-side muted small">${fmtDate(p.date)}</div></a>`;
      }).join('') || `<div class="empty">Aucun projet. <button class="link" data-exemple>Ouvrir l’exemple d’un T3 équipé</button></div>`}</div>`,
    bind(root) {
      const create = (exemple) => {
        const base = exemple ? exempleT3() : { rooms: [], items: [] };
        const p = { id: uid(), nom: exemple ? 'Exemple – T3 80 m²' : `Projet ${db().projets.length + 1}`, clientId: '', adresse: '', date: today(), createdAt: Date.now(), ...base };
        db().projets.unshift(p); saveNow();
        location.hash = `#/projets/${p.id}`;
      };
      $('[data-new]', root).addEventListener('click', () => create(confirm('Partir de l’exemple d’un T3 déjà équipé ?\n\nOK = exemple · Annuler = plan vide') ));
      $('[data-exemple]', root)?.addEventListener('click', () => create(true));
    },
  };
}

// ---------------------------------------------------------------- Projet
export function projetView(id, tab = 'plan') {
  const p = db().projets.find((x) => x.id === id);
  if (!p) return { html: '<div class="empty">Projet introuvable. <a href="#/projets">Retour</a></div>' };
  const a = analyse(p);
  const nErr = a.checks.filter((c) => c.level === 'erreur').length;
  const TABS = [['plan', 'Plan'], ['tableau', 'Tableau'], ['unifilaire', 'Schéma unifilaire'], ['verif', `Vérification${nErr ? ` <span class="badge st-refuse">${nErr}</span>` : ' ✓'}`]];

  const html = `
    <header class="head no-print">
      <a class="btn ghost" href="#/projets">${icon('back')}</a>
      <input class="title-input" data-pnom value="${esc(p.nom)}" aria-label="Nom du projet">
      <button class="btn" data-print>${icon('print')}<span class="hide-sm">Imprimer</span></button>
      <button class="btn primary" data-devis>${icon('devis')} Générer le devis</button>
    </header>
    <div class="tabs no-print">${TABS.map(([k, l]) => `<a href="#/projets/${p.id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</div>
    <div data-tab>${tab === 'plan' ? planHTML() : tab === 'tableau' ? tableauHTML(a) : tab === 'unifilaire' ? unifHTML(a) : verifHTML(a)}</div>
    <div class="print-only" data-printzone></div>`;

  return {
    title: p.nom,
    html,
    bind(root) {
      $('[data-pnom]', root).addEventListener('input', (e) => { p.nom = e.target.value; save(); });
      $('[data-devis]', root).addEventListener('click', () => genererDevis(p));
      $('[data-print]', root).addEventListener('click', () => {
        const a2 = analyse(p);
        const head = `<div class="p-proj"><h1>${esc(p.nom)}</h1><div>${esc(clientName(p.clientId))}${p.adresse ? ' · ' + esc(p.adresse) : ''} · ${fmtDate(today())} · ${fmtNum(surfaceHabitable(p), 0)} m²</div></div>`;
        const body = tab === 'plan' ? planSVG(p, a2.circuits) + legendHTML(a2.circuits, a2.longueurs)
          : tab === 'tableau' ? tableauSVG(a2.tab, a2.circuits) + circuitsTable(a2)
          : tab === 'unifilaire' ? unifilaireSVG(a2.tab, a2.circuits, a2.longueurs) : verifHTML(a2);
        $('[data-printzone]', root).innerHTML = head + body;
        window.print();
      });
      if (tab === 'plan') planEditor(root, p);
    },
  };
}

// ---------------------------------------------------------------- Onglets statiques
function legendHTML(circuits, longueurs) {
  return `<div class="legend">${circuits.map((c) => `<span class="leg"><i style="background:${colorOf(circuits, c)}"></i>${esc(c.nom)} · ${c.calibre} A · ${fmtNum(c.section)} mm²${longueurs?.get(c.id) ? ` · ${longueurs.get(c.id)} m` : ''}</span>`).join('')}</div>`;
}

function circuitsTable({ circuits, tab, longueurs }) {
  const idOf = (c) => tab.ids.find((d) => d.circuits.includes(c));
  return `<div class="table-wrap"><table class="table">
    <thead><tr><th></th><th>Circuit</th><th>Points</th><th>Section</th><th>Protection</th><th>Différentiel</th><th>Câble</th></tr></thead>
    <tbody>${circuits.map((c, i) => `<tr><td><i class="dot" style="background:${colorOf(circuits, c)}"></i>${i + 1}</td><td>${esc(c.nom)}</td><td>${c.items.length}${c.puissance ? ` (${fmtNum(c.puissance)} W)` : ''}</td>
      <td>${fmtNum(c.section)} mm²</td><td>${c.calibre} A</td><td>${idOf(c)?.id} (${idOf(c)?.type})</td><td>${longueurs.get(c.id)} m</td></tr>`).join('')}</tbody></table></div>`;
}

function tableauHTML(a) {
  const { tab, circuits } = a;
  if (!circuits.length) return '<div class="empty">Posez des prises et des éclairages sur le plan : le tableau se compose tout seul.</div>';
  return `<div class="kpis">
      <div class="kpi"><span>Circuits</span><strong>${circuits.length}</strong><small>${tab.aux.length} auxiliaire(s)</small></div>
      <div class="kpi"><span>Différentiels 30 mA</span><strong>${tab.ids.length}</strong><small>${tab.ids.filter((d) => d.type === 'A').length} type A · ${tab.ids.filter((d) => d.type === 'AC').length} type AC</small></div>
      <div class="kpi"><span>Coffret</span><strong>${tab.rows.length} rangée(s)</strong><small>${tab.modules} / ${tab.capacite} modules</small></div>
      <div class="kpi ${tab.reserve < 0.2 ? 'alert' : ''}"><span>Réserve</span><strong>${Math.round(tab.reserve * 100)} %</strong><small>minimum 20 %</small></div>
    </div>
    <section class="card"><h3>Vue du tableau</h3><div class="svg-box">${tableauSVG(tab, circuits)}</div></section>
    <section class="card"><h3>Circuits</h3>${circuitsTable(a)}
      <p class="muted small">Répartition automatique : 8 circuits max par différentiel, plaque, lave-linge et borne sur différentiel type A, éclairages et prises répartis sur des différentiels différents. Le câble est métré depuis le tableau sur le plan (+ ${fmtNum(1.5)} m par point, + 10 %).</p></section>`;
}

function unifHTML(a) {
  if (!a.circuits.length) return '<div class="empty">Aucun circuit pour l’instant.</div>';
  return `<section class="card"><h3>Schéma unifilaire</h3><div class="svg-box">${unifilaireSVG(a.tab, a.circuits, a.longueurs)}</div></section>`;
}

function verifHTML(a) {
  const ic = { erreur: '✖', attention: '!', ok: '✓' };
  const order = { erreur: 0, attention: 1, ok: 2 };
  return `<section class="card"><h3>Contrôle NF C 15-100 (logement)</h3><ul class="checks">${[...a.checks].sort((x, y) => order[x.level] - order[y.level])
    .map((c) => `<li class="ck-${c.level}"><b>${ic[c.level]}</b>${esc(c.msg)}</li>`).join('')}</ul>
    <p class="muted small">Contrôle des règles principales (nombre de prises et d’éclairages par pièce, circuits spécialisés, différentiels, réserve). Il ne remplace pas le contrôle Consuel.</p></section>`;
}

// ---------------------------------------------------------------- Éditeur de plan
function planHTML() {
  const toolBtn = (t, label, svg) => `<button class="tool" data-tool="${t}" title="${esc(label)}">${svg}<span>${esc(label)}</span></button>`;
  const sym = (t) => `<svg viewBox="-17 -17 34 34" fill="none" stroke="currentColor" stroke-width="1.8">${glyph(t)}</svg>`;
  return `
    <div class="palette no-print">
      <div class="pal-group">
        ${toolBtn('select', 'Sélection', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3l14 8-6 2-3 6z"/></svg>')}
        ${toolBtn('room', 'Pièce', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="4" width="18" height="16"/></svg>')}
      </div>
      ${PALETTE_GROUPS.map(([g, types]) => `<div class="pal-group"><small>${g}</small>${types.map((t) => toolBtn(t, SHORT[t], sym(t))).join('')}</div>`).join('')}
    </div>
    <p class="plan-hint muted small no-print" data-hint></p>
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
      </div>
      <aside class="plan-panel card" data-panel></aside>
    </div>
    <div data-legend></div>`;
}

const HINTS = {
  select: 'Touchez une pièce ou un symbole pour le modifier, faites-le glisser pour le déplacer. Glissez le fond pour vous déplacer, pincez ou molette pour zoomer.',
  room: 'Glissez pour dessiner une pièce (pas de 25 cm). Vous pourrez ensuite la nommer et ajuster ses dimensions.',
};

function planEditor(root, p) {
  const svg = $('[data-svg]', root), world = $('[data-world]', root);
  const panel = $('[data-panel]', root), legend = $('[data-legend]', root), hint = $('[data-hint]', root);
  let tool = 'select', sel = null, k = 1, tx = 0, ty = 0, preview = null, drag = null;
  let { circuits, longueurs } = analyse(p);
  const pointers = new Map();
  const hist = [JSON.stringify({ rooms: p.rooms, items: p.items })];
  let hi = 0;

  const snap = (v, st) => Math.round(Math.round(v / st) * st * 100) / 100;
  const toWorld = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left - tx) / k / S, y: (e.clientY - r.top - ty) / k / S }; };
  const itemById = (id) => p.items.find((i) => i.id === id);
  const roomById = (id) => p.rooms.find((r) => r.id === id);

  const draw = () => {
    world.setAttribute('transform', `translate(${tx},${ty}) scale(${k})`);
    const b = planBounds(p, 4);
    world.innerHTML = planContent(p, { colors: circuitColors(circuits), selected: sel, preview, bounds: b });
  };
  const drawLegend = () => { legend.innerHTML = circuits.length ? `<h3 class="leg-title">Circuits (générés automatiquement)</h3>${legendHTML(circuits, longueurs)}` : ''; };
  const commit = (record = true) => {
    ({ circuits, longueurs } = analyse(p));
    p.updatedAt = Date.now(); save();
    if (record) { hist.splice(hi + 1); hist.push(JSON.stringify({ rooms: p.rooms, items: p.items })); if (hist.length > 120) hist.shift(); hi = hist.length - 1; }
    draw(); drawPanel(); drawLegend();
  };
  const restore = (i) => { hi = i; const o = JSON.parse(hist[i]); p.rooms = o.rooms; p.items = o.items; sel = null; commit(false); };

  const fit = () => {
    const r = svg.getBoundingClientRect();
    const b = planBounds(p, 0.5);
    const w = (b.x1 - b.x0) * S, h = (b.y1 - b.y0) * S;
    k = Math.max(0.2, Math.min(3, Math.min(r.width / w, r.height / h)));
    tx = -b.x0 * S * k + (r.width - w * k) / 2;
    ty = -b.y0 * S * k + (r.height - h * k) / 2;
    draw();
  };
  const zoomAt = (cx, cy, f) => {
    const r = svg.getBoundingClientRect();
    const nk = Math.max(0.2, Math.min(5, k * f));
    const wx = (cx - r.left - tx) / k, wy = (cy - r.top - ty) / k;
    tx = cx - r.left - wx * nk; ty = cy - r.top - wy * nk; k = nk;
    draw();
  };

  const setTool = (t) => {
    tool = t;
    $$('[data-tool]', root).forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
    svg.dataset.tool = TYPES[t] ? 'symbol' : t;
    hint.textContent = HINTS[t] || `Touchez le plan pour poser : ${TYPES[t].label}. Touchez plusieurs fois pour en poser plusieurs. Échap ou « Sélection » pour arrêter.`;
  };

  // ---- Panneau de propriétés
  function drawPanel() {
    const it = sel?.kind === 'item' ? itemById(sel.id) : null;
    const r = sel?.kind === 'room' ? roomById(sel.id) : null;
    if (it) {
      const t = TYPES[it.type];
      const c = circuits.find((x) => x.items.includes(it.id));
      const room = roomOf(p, it);
      panel.innerHTML = `<div class="pp-head"><svg viewBox="-17 -17 34 34" fill="none" stroke="currentColor" stroke-width="1.8" style="color:${c ? colorOf(circuits, c) : '#374151'}">${glyph(it.type)}</svg><strong>${esc(t.label)}</strong></div>
        <p class="small">Pièce : <b>${esc(room?.nom || 'hors pièce')}</b></p>
        ${c ? `<p class="small">Circuit : <b style="color:${colorOf(circuits, c)}">${esc(c.nom)}</b><br>${fmtNum(c.section)} mm² · disjoncteur ${c.calibre} A</p>`
          : `<p class="small muted">${t.cat === 'commande' ? 'Commande de l’éclairage de la pièce.' : t.cat === 'tableau' ? 'Point de départ de tous les circuits (métré).' : 'Hors circuit de puissance.'}</p>`}
        ${it.type === 'rad' ? `<label class="field">Puissance (W)<input data-ip="puissance" inputmode="numeric" value="${it.puissance || 1500}"></label>` : ''}
        <div class="chips"><button class="btn" data-act="dup">${icon('copy')} Dupliquer</button><button class="btn ghost danger" data-act="del">${icon('trash')} Supprimer</button></div>`;
    } else if (r) {
      panel.innerHTML = `<div class="pp-head"><strong>Pièce</strong></div>
        <label class="field">Nom<input data-rp="nom" value="${esc(r.nom)}"></label>
        <label class="field">Type<select data-rp="type">${Object.entries(ROOM_TYPES).map(([k2, v]) => `<option value="${k2}" ${r.type === k2 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <div class="grid2 tight"><label class="field">Largeur (m)<input data-rp="w" inputmode="decimal" value="${fmtNum(r.w)}"></label>
          <label class="field">Longueur (m)<input data-rp="h" inputmode="decimal" value="${fmtNum(r.h)}"></label></div>
        <p class="small">Surface : <b data-surf>${fmtNum(roomArea(r), 2)} m²</b> · ${p.items.filter((i) => roomOf(p, i)?.id === r.id).length} symbole(s)</p>
        <div class="chips"><button class="btn ghost danger" data-act="delroom">${icon('trash')} Supprimer la pièce</button></div>`;
    } else {
      const pts = p.items.filter((i) => TYPES[i.type]?.ouvrage).length;
      panel.innerHTML = `<div class="pp-head"><strong>Projet</strong></div>
        <label class="field">Client<select data-pp="clientId"><option value="">—</option>${db().clients.map((c) => `<option value="${c.id}" ${p.clientId === c.id ? 'selected' : ''}>${esc(clientName(c.id))}</option>`).join('')}</select></label>
        <label class="field">Adresse du chantier<input data-pp="adresse" value="${esc(p.adresse || '')}"></label>
        <p class="small">${p.rooms.length} pièce(s) · <b>${fmtNum(surfaceHabitable(p), 1)} m²</b> habitables<br>${pts} point(s) · ${circuits.length} circuit(s)</p>
        ${!p.rooms.length ? `<button class="btn" data-act="exemple">Charger l’exemple T3</button>` : ''}
        <p class="muted small">1. Outil « Pièce » : dessinez les pièces.<br>2. Choisissez un symbole et touchez le plan pour le poser.<br>3. Placez le tableau (TE).<br>4. Onglets Tableau / Unifilaire, puis « Générer le devis ».</p>`;
    }
  }

  panel.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.ip) { itemById(sel.id)[el.dataset.ip] = num(el.value); draw(); }
    if (el.dataset.rp) {
      const r = roomById(sel.id), key = el.dataset.rp;
      if (key === 'w' || key === 'h') { const v = num(el.value); if (v >= 0.5) r[key] = round2(v); $('[data-surf]', panel).textContent = `${fmtNum(roomArea(r), 2)} m²`; }
      else if (key === 'type') {
        const old = r.nom;
        const def = /^Pièce \d+$/.test(old) || Object.values(ROOM_TYPES).some((v) => old.startsWith(v));
        r.type = el.value;
        if (def) {
          const base = ROOM_TYPES[r.type];
          const same = p.rooms.filter((x) => x !== r && x.nom.startsWith(base)).length;
          r.nom = same ? `${base} ${same + 1}` : base;
          $('[data-rp="nom"]', panel).value = r.nom;
        }
      } else r[key] = el.value;
      draw();
    }
    if (el.dataset.pp) { p[el.dataset.pp] = el.value; save(); }
  });
  panel.addEventListener('change', (e) => { if (e.target.dataset.ip || e.target.dataset.rp) commit(); });
  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'del') removeSelection();
    if (act === 'dup') {
      const it = itemById(sel.id);
      const copy = { ...it, id: uid(), x: round2(it.x + 0.4) };
      p.items.push(copy); sel = { kind: 'item', id: copy.id }; commit();
    }
    if (act === 'delroom') removeSelection();
    if (act === 'exemple') { const ex = exempleT3(); p.rooms = ex.rooms; p.items = ex.items; commit(); fit(); }
  });

  function removeSelection() {
    if (!sel) return;
    if (sel.kind === 'item') p.items = p.items.filter((i) => i.id !== sel.id);
    else {
      const inside = p.items.filter((i) => roomOf(p, i)?.id === sel.id);
      if (inside.length && !confirm(`Supprimer la pièce et ses ${inside.length} symbole(s) ?`)) return;
      const ids = new Set(inside.map((i) => i.id));
      p.items = p.items.filter((i) => !ids.has(i.id));
      p.rooms = p.rooms.filter((r) => r.id !== sel.id);
    }
    sel = null; commit();
  }

  // ---- Interactions sur le plan
  svg.addEventListener('pointerdown', (e) => {
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      drag = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), k0: k, tx0: tx, ty0: ty, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      preview = null;
      return;
    }
    const w = toWorld(e);
    if (TYPES[tool]) {
      if (tool === 'tableau') p.items = p.items.filter((i) => i.type !== 'tableau');
      const it = { id: uid(), type: tool, x: snap(w.x, 0.05), y: snap(w.y, 0.05) };
      if (tool === 'rad') it.puissance = TYPES.rad.puissance;
      p.items.push(it);
      sel = { kind: 'item', id: it.id };
      commit();
      drag = { kind: 'item', it, dx: 0, dy: 0, moved: false };
      return;
    }
    if (tool === 'room') {
      drag = { kind: 'newroom', x0: snap(w.x, 0.25), y0: snap(w.y, 0.25) };
      preview = { x: drag.x0, y: drag.y0, w: 0, h: 0 };
      return;
    }
    const h = e.target.closest('[data-handle]'), itEl = e.target.closest('[data-item]'), rEl = e.target.closest('[data-room]');
    if (h) {
      const r = roomById(h.dataset.handle);
      drag = { kind: 'resize', r, start: w, w0: r.w, h0: r.h };
    } else if (itEl) {
      const it = itemById(itEl.dataset.item);
      sel = { kind: 'item', id: it.id };
      drag = { kind: 'item', it, dx: it.x - w.x, dy: it.y - w.y, moved: false };
    } else if (rEl) {
      const r = roomById(rEl.dataset.room);
      sel = { kind: 'room', id: r.id };
      drag = { kind: 'room', r, start: w, x0: r.x, y0: r.y, items: p.items.filter((i) => roomOf(p, i)?.id === r.id).map((i) => ({ i, x: i.x, y: i.y })) };
    } else {
      sel = null;
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, tx0: tx, ty0: ty };
    }
    draw(); drawPanel();
  });

  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !drag) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.kind === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const r = svg.getBoundingClientRect();
      const nk = Math.max(0.2, Math.min(5, drag.k0 * Math.hypot(a.x - b.x, a.y - b.y) / drag.d0));
      const wx = (drag.cx - r.left - drag.tx0) / drag.k0, wy = (drag.cy - r.top - drag.ty0) / drag.k0;
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      k = nk; tx = cx - r.left - wx * nk; ty = cy - r.top - wy * nk;
      draw(); return;
    }
    const w = toWorld(e);
    if (drag.kind === 'item') { drag.it.x = snap(w.x + drag.dx, 0.05); drag.it.y = snap(w.y + drag.dy, 0.05); drag.moved = true; }
    if (drag.kind === 'room') {
      const dx = snap(w.x - drag.start.x, 0.25), dy = snap(w.y - drag.start.y, 0.25);
      drag.r.x = round2(drag.x0 + dx); drag.r.y = round2(drag.y0 + dy);
      for (const m of drag.items) { m.i.x = round2(m.x + dx); m.i.y = round2(m.y + dy); }
      drag.moved = dx !== 0 || dy !== 0;
    }
    if (drag.kind === 'resize') {
      drag.r.w = Math.max(0.5, snap(drag.w0 + w.x - drag.start.x, 0.25));
      drag.r.h = Math.max(0.5, snap(drag.h0 + w.y - drag.start.y, 0.25));
      drag.moved = true;
    }
    if (drag.kind === 'newroom') {
      const x = snap(w.x, 0.25), y = snap(w.y, 0.25);
      preview = { x: Math.min(x, drag.x0), y: Math.min(y, drag.y0), w: Math.abs(x - drag.x0), h: Math.abs(y - drag.y0) };
    }
    if (drag.kind === 'pan') { tx = drag.tx0 + e.clientX - drag.sx; ty = drag.ty0 + e.clientY - drag.sy; }
    draw();
  });

  const end = (e) => {
    pointers.delete(e.pointerId);
    if (!drag) return;
    if (drag.kind === 'pinch') { if (pointers.size === 0) drag = null; return; }
    if (drag.kind === 'newroom') {
      if (preview && preview.w >= 0.5 && preview.h >= 0.5) {
        const r = { id: uid(), nom: `Pièce ${p.rooms.length + 1}`, type: 'autre', ...preview };
        p.rooms.push(r); sel = { kind: 'room', id: r.id };
        preview = null; setTool('select'); commit();
        $('[data-rp="type"]', panel)?.focus();
      } else { preview = null; draw(); }
    } else if (drag.moved) commit();
    else if (drag.kind !== 'pan') drawPanel();
    drag = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

  $$('[data-tool]', root).forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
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
    if (e.key === 'Escape') { sel = null; setTool('select'); draw(); drawPanel(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) { if (hi < hist.length - 1) restore(hi + 1); } else if (hi > 0) restore(hi - 1); }
  };
  document.addEventListener('keydown', onKey);

  setTool('select');
  drawPanel(); drawLegend();
  requestAnimationFrame(fit);
}

// ---------------------------------------------------------------- Devis depuis le plan
const FIL = { 1.5: 'FIL-H07-15', 2.5: 'FIL-H07-25', 4: 'FIL-H07-4', 6: 'FIL-H07-6', 10: 'FIL-H07-10' };
const GAINE = { 1.5: 'GAI-ICTA-16', 2.5: 'GAI-ICTA-20', 4: 'GAI-ICTA-20', 6: 'GAI-ICTA-25', 10: 'GAI-ICTA-25' };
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
    else libre(label || ref, 'u', qte, 0);
  };

  // 1. Points par pièce
  const parPiece = new Map();
  for (const it of pts) {
    const room = roomOf(p, it)?.nom || 'Autres';
    if (!parPiece.has(room)) parPiece.set(room, new Map());
    const m = parPiece.get(room);
    m.set(it.type, (m.get(it.type) || 0) + 1);
  }
  for (const r of p.rooms.map((x) => x.nom).concat('Autres')) {
    const m = parPiece.get(r);
    if (!m) continue;
    titre(r);
    for (const [type, n] of m) {
      const t = TYPES[type], o = ouv(t.ouvrage);
      if (!o) { libre(t.label, 'u', n, 0); continue; }
      const l = lineFrom('ouvrage', o);
      l.qte = n;
      l.designation = o.nom.replace(' (hors câblage)', '');
      if (['o-p-pcs', 'o-p-sortie'].includes(o.id)) l.designation += ` – ${t.label}`;
      lignes.push(l);
    }
  }

  // 2. Câblage métré
  titre('Câblage des circuits (métré sur plan)');
  for (const c of circuits) {
    const fil = art(FIL[c.section]), gaine = art(GAINE[c.section]);
    const L = longueurs.get(c.id);
    const v = (fil ? 3 * vente(fil) : 0) + (gaine ? vente(gaine) : 0);
    const n = (fil ? 3 * articleNet(fil) : 0) + (gaine ? articleNet(gaine) : 0);
    libre(`Circuit « ${c.nom} » : fil H07V-U 3 × ${fmtNum(c.section)} mm² sous conduit ICTA`, 'm', L,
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

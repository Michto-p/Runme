// Logique de l'installation (fonctions pures, testées) :
// pièces, circuits (automatiques ou personnalisés), tableau, liaisons, vérifications NF C 15-100, métré.
import { TYPES, isCommand, isReceiver } from './symbols.js';
import { differentiels } from '../calc.js';
import { polyArea, pointInPoly, distToPoly, rectPts } from './geom.js';

export const ROOM_TYPES = {
  sejour: 'Séjour', chambre: 'Chambre', cuisine: 'Cuisine', sdb: 'Salle de bain', wc: 'WC',
  entree: 'Entrée / couloir', bureau: 'Bureau', cellier: 'Cellier / buanderie', garage: 'Garage',
  exterieur: 'Extérieur', autre: 'Autre',
};

export const MAX_ECLAIRAGE = 8;
export const MAX_PRISES = 8; // socles par circuit 2,5 mm² / 20 A (la norme en tolère 12)
export const MAX_PRISES_CUISINE = 6;
export const MAX_VOLETS = 8;
export const MAX_CIRCUITS_PAR_ID = 8;
export const MODULES_PAR_RANGEE = 13;
export const DIFF_TYPES = ['AC', 'A', 'F', 'B'];
export const SECTIONS_CIRCUIT = [1.5, 2.5, 4, 6, 10, 16];
export const CALIBRES_CIRCUIT = [2, 6, 10, 16, 20, 25, 32, 40];
export const CALIBRES_ID = [25, 40, 63, 80];

/** Modules complémentaires proposés dans le tableau. */
export const EXTRA_MODULES = {
  parafoudre: { label: 'Parafoudre', modules: 2 },
  prise: { label: 'Prise modulaire', modules: 3 },
  minuterie: { label: 'Minuterie', modules: 1 },
  horloge: { label: 'Interrupteur horaire', modules: 1 },
  delesteur: { label: 'Délesteur', modules: 2 },
  voyant: { label: 'Voyant', modules: 1 },
  contacteur: { label: 'Contacteur', modules: 1 },
  libre: { label: 'Module libre', modules: 1 },
};

/** Met un projet au format courant (anciennes pièces rectangulaires, champs manquants). */
export function normalize(p) {
  p.rooms ||= []; p.items ||= []; p.walls ||= []; p.openings ||= [];
  p.circuits ||= []; p.extras ||= []; p.hidden ||= [];
  if (p.diffs === undefined) p.diffs = null;
  for (const r of p.rooms) {
    if (!r.pts) { r.pts = rectPts(r.x, r.y, r.w, r.h); delete r.x; delete r.y; delete r.w; delete r.h; }
  }
  return p;
}

export const roomArea = (r) => polyArea(r.pts);

/** Pièce qui contient le symbole (tolérance pour les symboles posés sur les murs). */
export function roomOf(p, it, tol = 0.25) {
  if (!it) return null;
  let best = null;
  for (const r of p.rooms) if (pointInPoly(it, r.pts) && (!best || roomArea(r) < roomArea(best))) best = r;
  if (best) return best;
  let bd = tol;
  for (const r of p.rooms) {
    const d = distToPoly(it, r.pts);
    if (d <= bd) { bd = d; best = r; }
  }
  return best;
}

export const surfaceHabitable = (p) =>
  p.rooms.filter((r) => !['garage', 'exterieur'].includes(r.type)).reduce((s, r) => s + roomArea(r), 0);

export const isPowered = (type) => ['eclairage', 'prise', 'special', 'chauffage', 'volet'].includes(TYPES[type]?.cat);

const chunk = (arr, size, weight = () => 1) => {
  const out = [];
  let cur = [], w = 0;
  for (const x of arr) {
    const k = weight(x);
    if (cur.length && w + k > size) { out.push(cur); cur = []; w = 0; }
    cur.push(x); w += k;
  }
  if (cur.length) out.push(cur);
  return out;
};

const puissanceOf = (it) => Number(it.puissance) || TYPES[it.type]?.puissance || 0;
const chauffageSpec = (w) => (w <= 2250 ? { section: 1.5, calibre: 10 } : w <= 3500 ? { section: 1.5, calibre: 16 }
  : w <= 4500 ? { section: 2.5, calibre: 20 } : { section: 4, calibre: 25 });

/** Circuits automatiques pour les symboles qui n'ont pas de circuit choisi à la main. */
export function autoCircuits(p, items = p.items, startIndex = 0) {
  const roomIndex = new Map(p.rooms.map((r, i) => [r.id, i]));
  const withRoom = items.filter((it) => isPowered(it.type)).map((it) => ({ it, room: roomOf(p, it) }));
  withRoom.sort((a, b) => (roomIndex.get(a.room?.id) ?? 999) - (roomIndex.get(b.room?.id) ?? 999) || a.it.y - b.it.y || a.it.x - b.it.x);
  const of = (pred) => withRoom.filter(({ it, room }) => pred(TYPES[it.type] || {}, it, room));
  const circuits = [];
  const roomsOf = (group) => [...new Set(group.map((g) => g.room?.nom || 'Hors pièce'))];
  const add = (cat, base, group, spec, n, total, extra = {}) => {
    const rs = roomsOf(group);
    circuits.push({
      id: `auto-${startIndex + circuits.length + 1}`, auto: true, cat,
      nom: `${base}${total > 1 ? ' ' + n : ''}${cat === 'special' ? '' : ` (${rs.slice(0, 3).join(', ')}${rs.length > 3 ? '…' : ''})`}`,
      section: spec.section, calibre: spec.calibre, typeA: !!spec.typeA,
      items: group.map((g) => g.it.id), rooms: rs, puissance: spec.puissance || 0, ...extra,
    });
  };

  const ecl = chunk(of((t) => t.cat === 'eclairage'), MAX_ECLAIRAGE);
  ecl.forEach((g, i) => add('eclairage', 'Éclairage', g, { section: 1.5, calibre: 16 }, i + 1, ecl.length));
  const socles = (g) => TYPES[g.it.type].socles || 1;
  const cuis = chunk(of((t, it, room) => t.cat === 'prise' && room?.type === 'cuisine'), MAX_PRISES_CUISINE, socles);
  cuis.forEach((g, i) => add('prise', 'Prises cuisine', g, { section: 2.5, calibre: 20 }, i + 1, cuis.length));
  const pr = chunk(of((t, it, room) => t.cat === 'prise' && room?.type !== 'cuisine'), MAX_PRISES, socles);
  pr.forEach((g, i) => add('prise', 'Prises', g, { section: 2.5, calibre: 20 }, i + 1, pr.length));
  const vr = chunk(of((t) => t.cat === 'volet'), MAX_VOLETS);
  vr.forEach((g, i) => add('volet', 'Volets roulants', g, { section: 1.5, calibre: 16 }, i + 1, vr.length));
  const rads = chunk(of((t) => t.cat === 'chauffage'), 3500, (g) => puissanceOf(g.it));
  rads.forEach((g, i) => {
    const w = g.reduce((s, x) => s + puissanceOf(x.it), 0);
    add('chauffage', 'Chauffage', g, { ...chauffageSpec(w), puissance: w }, i + 1, rads.length);
  });
  for (const g of of((t) => t.cat === 'special')) {
    const t = TYPES[g.it.type];
    const spec = t.custom ? { section: Number(g.it.section) || t.circuit.section, calibre: Number(g.it.calibre) || t.circuit.calibre, typeA: !!g.it.typeA } : t.circuit;
    add('special', (t.custom && g.it.label) || t.label, [g], spec, 1, 1, { type: g.it.type });
  }
  return circuits;
}

/** Tous les circuits : ceux définis à la main (dans l'ordre), puis les automatiques. */
export function buildCircuits(p) {
  const manualIds = new Set(p.circuits.map((c) => c.id));
  const manual = p.circuits.map((c) => {
    const items = p.items.filter((it) => it.circuitId === c.id && isPowered(it.type));
    const rs = [...new Set(items.map((it) => roomOf(p, it)?.nom || 'Hors pièce'))];
    return { ...c, manual: true, items: items.map((it) => it.id), rooms: rs, puissance: items.reduce((s, it) => s + (TYPES[it.type]?.cat === 'chauffage' ? puissanceOf(it) : 0), 0) };
  });
  const free = p.items.filter((it) => !manualIds.has(it.circuitId));
  return [...manual, ...autoCircuits(p, free, manual.length)];
}

const pickTarget = (c, pool) => {
  const free = pool.filter((d) => d.circuits.length < MAX_CIRCUITS_PAR_ID);
  if (!free.length) return null;
  // Répartit chaque catégorie (éclairage, prises…) sur des différentiels différents.
  const score = (d) => d.circuits.filter((x) => x.cat === c.cat).length * 100 + d.circuits.length * 10 + (d.type !== 'AC' && !c.typeA ? 5 : 0);
  return free.reduce((a, b) => (score(b) < score(a) ? b : a));
};

/** Composition du tableau : différentiels, répartition des circuits, rangées, réserve. */
export function composeTableau(p, circuits) {
  const surface = surfaceHabitable(p);
  let ids;
  const rest = [];
  if (p.diffs?.length) {
    ids = p.diffs.map((d) => ({ ...d, circuits: [] }));
    for (const c of circuits) {
      const d = c.diffId && ids.find((x) => x.id === c.diffId);
      d ? d.circuits.push(c) : rest.push(c);
    }
  } else {
    const nA = Math.max(1, Math.ceil(circuits.filter((c) => c.typeA).length / MAX_CIRCUITS_PAR_ID));
    const others = circuits.filter((c) => !c.typeA).length;
    const n = Math.max(differentiels(surface || 1).nombre, Math.ceil(circuits.length / MAX_CIRCUITS_PAR_ID), nA + (others ? 1 : 0));
    ids = Array.from({ length: n }, (_, i) => ({ id: 'ID' + (i + 1), nom: 'ID' + (i + 1), type: i < nA ? 'A' : 'AC', circuits: [], auto: true }));
    rest.push(...circuits);
  }
  for (const c of [...rest.filter((x) => x.typeA), ...rest.filter((x) => !x.typeA)]) {
    let target = pickTarget(c, c.typeA ? ids.filter((d) => d.type !== 'AC') : ids);
    if (!target) {
      target = { id: 'ID' + (ids.length + 1), nom: 'ID' + (ids.length + 1), type: c.typeA ? 'A' : 'AC', circuits: [], auto: true };
      ids.push(target);
    }
    target.circuits.push(c);
  }
  for (const d of ids) {
    d.circuits.sort((a, b) => circuits.indexOf(a) - circuits.indexOf(b));
    if (!d.calibre) d.calibre = d.circuits.some((c) => c.calibre >= 32) || d.circuits.reduce((s, c) => s + c.calibre, 0) > 120 ? 63 : 40;
  }

  // Appareillage complémentaire automatique.
  const aux = [];
  const byId = new Map(p.items.map((it) => [it.id, it]));
  for (const c of circuits) {
    if (c.type === 'ce') aux.push({ kind: 'hc', label: 'Contacteur HC', circuitId: c.id, modules: 1 });
    if (c.cat === 'eclairage') {
      const rooms = new Set();
      for (const it of p.items.filter((x) => x.type === 'bp')) {
        const targets = (it.cibles || []).map((id) => byId.get(id)).filter(Boolean);
        const lit = targets.length ? targets.some((t) => c.items.includes(t.id)) : c.items.some((id) => roomOf(p, byId.get(id))?.id === roomOf(p, it)?.id);
        if (lit) rooms.add(roomOf(p, it)?.id);
      }
      for (const r of rooms) aux.push({ kind: 'tl', label: 'Télérupteur', circuitId: c.id, room: r, modules: 1 });
    }
  }

  // Rangées : une rangée par différentiel (ID + circuits + auxiliaires + modules ajoutés), 13 modules.
  const rows = [];
  const pushModules = (mods) => {
    let row = [], used = 0;
    for (const m of mods) {
      if (used + m.modules > MODULES_PAR_RANGEE) { rows.push(row); row = []; used = 0; }
      row.push(m); used += m.modules;
    }
    rows.push(row);
  };
  const general = p.extras.filter((e) => !ids.some((d) => d.id === e.diffId));
  if (general.length) pushModules(general.map((e) => ({ kind: 'extra', ref: e, modules: Number(e.modules) || 1 })));
  for (const d of ids) {
    const mods = [{ kind: 'id', ref: d, modules: 2 }];
    for (const c of d.circuits) {
      mods.push({ kind: 'disj', ref: c, modules: 1 });
      for (const a of aux.filter((x) => x.circuitId === c.id)) mods.push({ kind: a.kind, ref: a, modules: 1 });
    }
    for (const e of p.extras.filter((x) => x.diffId === d.id)) mods.push({ kind: 'extra', ref: e, modules: Number(e.modules) || 1 });
    pushModules(mods);
  }
  const used = rows.flat().reduce((s, m) => s + m.modules, 0);
  while (used / (rows.length * MODULES_PAR_RANGEE) > 0.8) rows.push([]);
  const capacite = rows.length * MODULES_PAR_RANGEE;
  return { surface, ids, aux, rows, modules: used, capacite, reserve: (capacite - used) / capacite, manual: !!p.diffs?.length };
}

/** Rend les circuits et les différentiels modifiables : la répartition actuelle est figée. */
export function figerTableau(p, makeId) {
  const circuits = buildCircuits(p);
  const tab = composeTableau(p, circuits);
  const diffIdMap = new Map();
  if (!p.diffs?.length) {
    p.diffs = tab.ids.map((d) => { const id = makeId(); diffIdMap.set(d.id, id); return { id, nom: d.nom, type: d.type, calibre: d.calibre }; });
  } else for (const d of tab.ids) { if (!p.diffs.some((x) => x.id === d.id)) { const id = makeId(); diffIdMap.set(d.id, id); p.diffs.push({ id, nom: d.nom, type: d.type, calibre: d.calibre }); } else diffIdMap.set(d.id, d.id); }
  for (const d of tab.ids) {
    for (const c of d.circuits) {
      if (c.auto) {
        const id = makeId();
        p.circuits.push({ id, nom: c.nom, cat: c.cat, section: c.section, calibre: c.calibre, typeA: c.typeA, type: c.type, diffId: diffIdMap.get(d.id) });
        for (const itId of c.items) { const it = p.items.find((x) => x.id === itId); if (it) it.circuitId = id; }
      } else {
        const mc = p.circuits.find((x) => x.id === c.id);
        if (mc) mc.diffId = diffIdMap.get(d.id);
      }
    }
  }
}

/** Revient à la répartition entièrement automatique. */
export function resetAuto(p) {
  p.circuits = []; p.diffs = null;
  for (const it of p.items) delete it.circuitId;
  for (const e of p.extras) delete e.diffId;
}

/** Relie chaque commande sans liaison aux récepteurs de sa pièce. */
export function autoLink(p) {
  let n = 0;
  for (const cmd of p.items.filter((x) => isCommand(x.type) && !(x.cibles || []).length)) {
    const room = roomOf(p, cmd);
    if (!room) continue;
    const wanted = cmd.type === 'cmdvr' ? (t) => TYPES[t]?.cat === 'volet' : (t) => TYPES[t]?.cat === 'eclairage';
    const targets = p.items.filter((x) => wanted(x.type) && roomOf(p, x)?.id === room.id);
    if (targets.length) { cmd.cibles = targets.map((t) => t.id); n++; }
  }
  return n;
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const DESCENTE = 1.5; // m de câble vertical moyen par point
export const MARGE_CABLE = 1.1;

/** Métré : longueur de câble de chaque circuit, du tableau à chaque point (chemin au plus proche). */
export function metre(p, circuits) {
  const te = p.items.find((it) => it.type === 'tableau') || { x: 0, y: 0 };
  const byId = new Map(p.items.map((it) => [it.id, it]));
  const res = new Map();
  const circuitOf = new Map();
  for (const c of circuits) {
    let pos = te, total = 0;
    const rest = c.items.map((id) => byId.get(id)).filter(Boolean);
    for (const it of rest) circuitOf.set(it.id, c);
    while (rest.length) {
      let k = 0;
      for (let i = 1; i < rest.length; i++) if (dist(pos, rest[i]) < dist(pos, rest[k])) k = i;
      total += dist(pos, rest[k]) + DESCENTE;
      pos = rest.splice(k, 1)[0];
    }
    res.set(c.id, total);
  }
  // Commandes : vers les récepteurs reliés, sinon vers le point lumineux le plus proche de la pièce.
  for (const cmd of p.items.filter((x) => isCommand(x.type))) {
    const targets = (cmd.cibles || []).map((id) => byId.get(id)).filter(Boolean);
    if (targets.length) {
      for (const t of targets) { const c = circuitOf.get(t.id); if (c) res.set(c.id, res.get(c.id) + dist(cmd, t) + DESCENTE); }
      continue;
    }
    const room = roomOf(p, cmd);
    let best = null;
    for (const c of circuits.filter((x) => x.cat === 'eclairage')) {
      for (const id of c.items) {
        const l = byId.get(id);
        if (roomOf(p, l)?.id !== room?.id) continue;
        if (!best || dist(cmd, l) < best.d) best = { d: dist(cmd, l), c };
      }
    }
    if (best) res.set(best.c.id, res.get(best.c.id) + best.d + DESCENTE);
  }
  for (const [k, v] of res) res.set(k, Math.ceil(v * MARGE_CABLE));
  return res;
}

/** Vérifications principales NF C 15-100 (logement). */
export function verifier(p, circuits, tab) {
  const out = [];
  const E = (msg) => out.push({ level: 'erreur', msg });
  const W = (msg) => out.push({ level: 'attention', msg });
  const O = (msg) => out.push({ level: 'ok', msg });
  const itemsIn = (r) => p.items.filter((it) => roomOf(p, it)?.id === r.id);
  const count = (list, cats) => list.reduce((s, it) => s + (cats.includes(TYPES[it.type]?.cat) ? (TYPES[it.type].socles || 1) : 0), 0);
  const has = (type) => p.items.some((it) => it.type === type);
  const linked = new Set(p.items.flatMap((it) => it.cibles || []));
  const anyLinks = linked.size > 0;

  if (!p.rooms.length) E('Dessinez au moins une pièce sur le plan.');
  if (!has('tableau')) W('Placez le tableau électrique sur le plan : il sert de départ au métré des câbles.');

  for (const r of p.rooms) {
    const its = itemsIn(r);
    const n = r.nom || ROOM_TYPES[r.type];
    const pcs = count(its, ['prise']);
    const lums = its.filter((it) => TYPES[it.type]?.cat === 'eclairage');
    if (r.type !== 'exterieur' && !lums.length) E(`${n} : au moins 1 point d’éclairage est obligatoire.`);
    if (lums.length && r.type !== 'exterieur') {
      if (!count(its, ['commande'])) W(`${n} : aucune commande pour l’éclairage.`);
      else if (anyLinks) {
        const libres = lums.filter((l) => !linked.has(l.id)).length;
        if (libres) W(`${n} : ${libres} point(s) lumineux relié(s) à aucune commande.`);
      }
    }
    const s = roomArea(r);
    if (r.type === 'sejour') {
      const min = Math.min(Math.max(5, Math.ceil(s / 4)), 10);
      pcs < min ? E(`${n} : ${pcs} prise(s), minimum ${min} (1 par 4 m², au moins 5).`) : O(`${n} : ${pcs} prises (min. ${min}).`);
      if (!its.some((it) => it.type === 'rj45')) W(`${n} : une prise RJ45 est obligatoire.`);
    }
    if (r.type === 'chambre') {
      pcs < 3 ? E(`${n} : ${pcs} prise(s), minimum 3.`) : O(`${n} : ${pcs} prises (min. 3).`);
      if (!its.some((it) => it.type === 'rj45')) W(`${n} : une prise RJ45 est obligatoire.`);
    }
    if (r.type === 'cuisine') {
      pcs < 6 ? E(`${n} : ${pcs} prise(s), minimum 6 dont 4 au-dessus du plan de travail.`) : O(`${n} : ${pcs} prises (min. 6).`);
      if (!its.some((it) => it.type === 'plaque')) E(`${n} : un circuit plaque de cuisson 32 A est obligatoire.`);
    }
    if (['bureau', 'entree', 'sdb', 'cellier'].includes(r.type) && s >= 4 && pcs < 1) W(`${n} : au moins 1 prise est demandée.`);
  }

  for (const c of circuits) {
    const socles = c.items.reduce((s, id) => s + (TYPES[p.items.find((x) => x.id === id)?.type]?.socles || 0), 0);
    if (c.cat === 'eclairage' && c.items.length > MAX_ECLAIRAGE) E(`${c.nom} : ${c.items.length} points lumineux, 8 maximum par circuit.`);
    if (c.cat === 'prise' && c.section <= 1.5 && socles > 8) E(`${c.nom} : ${socles} socles en 1,5 mm², 8 maximum.`);
    if (c.cat === 'prise' && c.section >= 2.5 && socles > 12) E(`${c.nom} : ${socles} socles, 12 maximum.`);
    if (c.calibre > ({ 1.5: 16, 2.5: 20, 4: 25, 6: 32, 10: 50, 16: 63 }[c.section] || 999)) E(`${c.nom} : disjoncteur ${c.calibre} A trop fort pour ${c.section} mm².`);
  }
  for (const d of tab.ids) {
    if (d.circuits.length > MAX_CIRCUITS_PAR_ID) E(`${d.nom} : ${d.circuits.length} circuits, 8 maximum par différentiel.`);
    for (const c of d.circuits) if (c.typeA && d.type === 'AC') E(`${c.nom} doit être protégé par un différentiel de type A (ou F/B), pas ${d.nom} type AC.`);
  }
  const spec = circuits.filter((c) => c.cat === 'special' && c.calibre === 20).length;
  spec < 3 ? E(`${spec} circuit(s) spécialisé(s) 20 A : il en faut au moins 3 (lave-linge, lave-vaisselle, four…).`) : O(`${spec} circuits spécialisés 20 A.`);
  has('daaf') ? O('Détecteur de fumée présent.') : E('Au moins 1 détecteur de fumée (DAAF) est obligatoire.');
  if (circuits.length) {
    if (!tab.ids.some((d) => d.type !== 'AC')) E('Au moins un différentiel de type A est obligatoire.');
    O(`${tab.ids.length} interrupteur(s) différentiel(s) 30 mA dont ${tab.ids.filter((d) => d.type !== 'AC').length} de type A/F/B.`);
    tab.reserve >= 0.2 ? O(`Réserve du tableau : ${Math.round(tab.reserve * 100)} % (min. 20 %).`) : E('Réserve du tableau inférieure à 20 %.');
  }
  const cmds = p.items.filter((x) => isCommand(x.type));
  if (anyLinks) {
    const sans = cmds.filter((c) => !(c.cibles || []).length).length;
    if (sans) W(`${sans} commande(s) reliée(s) à aucun récepteur.`);
  }
  return out;
}

export { isCommand, isReceiver };

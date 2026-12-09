// Logique de l'installation (fonctions pures, testées) :
// pièces, circuits automatiques, composition du tableau, vérifications NF C 15-100, métré.
import { TYPES } from './symbols.js';
import { differentiels } from '../calc.js';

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

export const roomArea = (r) => r.w * r.h;

/** Pièce qui contient le symbole (tolérance pour les symboles posés sur les murs). */
export function roomOf(p, it, tol = 0.25) {
  if (!it) return null;
  for (const t of [0, tol]) {
    let best = null;
    for (const r of p.rooms) {
      if (it.x >= r.x - t && it.x <= r.x + r.w + t && it.y >= r.y - t && it.y <= r.y + r.h + t) {
        if (!best || roomArea(r) < roomArea(best)) best = r;
      }
    }
    if (best) return best;
  }
  return null;
}

export const surfaceHabitable = (p) =>
  p.rooms.filter((r) => !['garage', 'exterieur'].includes(r.type)).reduce((s, r) => s + roomArea(r), 0);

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

/** Génère les circuits à partir des symboles posés sur le plan. */
export function autoCircuits(p) {
  const roomIndex = new Map(p.rooms.map((r, i) => [r.id, i]));
  const withRoom = p.items.map((it) => ({ it, room: roomOf(p, it) }));
  const order = (a, b) => (roomIndex.get(a.room?.id) ?? 999) - (roomIndex.get(b.room?.id) ?? 999) || a.it.y - b.it.y || a.it.x - b.it.x;
  withRoom.sort(order);
  const of = (pred) => withRoom.filter(({ it }) => pred(TYPES[it.type] || {}, it));
  const circuits = [];
  const rooms = (group) => [...new Set(group.map((g) => g.room?.nom || 'Hors pièce'))];
  const add = (cat, base, group, spec, n, total) => {
    const rs = rooms(group);
    circuits.push({
      id: 'c' + (circuits.length + 1), cat,
      nom: `${base}${total > 1 ? ' ' + n : ''}${cat === 'special' ? '' : ` (${rs.slice(0, 3).join(', ')}${rs.length > 3 ? '…' : ''})`}`,
      section: spec.section, calibre: spec.calibre, typeA: !!spec.typeA,
      items: group.map((g) => g.it.id), rooms: rs,
      puissance: spec.puissance || 0,
    });
  };

  const ecl = chunk(of((t) => t.cat === 'eclairage'), MAX_ECLAIRAGE);
  ecl.forEach((g, i) => add('eclairage', 'Éclairage', g, { section: 1.5, calibre: 16 }, i + 1, ecl.length));

  const socles = (g) => TYPES[g.it.type].socles || 1;
  const cuis = chunk(of((t, it) => t.cat === 'prise' && roomOf(p, it)?.type === 'cuisine'), MAX_PRISES_CUISINE, socles);
  cuis.forEach((g, i) => add('prise', 'Prises cuisine', g, { section: 2.5, calibre: 20 }, i + 1, cuis.length));
  const prises = chunk(of((t, it) => t.cat === 'prise' && roomOf(p, it)?.type !== 'cuisine'), MAX_PRISES, socles);
  prises.forEach((g, i) => add('prise', 'Prises', g, { section: 2.5, calibre: 20 }, i + 1, prises.length));

  const vr = chunk(of((t) => t.cat === 'volet'), MAX_VOLETS);
  vr.forEach((g, i) => add('volet', 'Volets roulants', g, { section: 1.5, calibre: 16 }, i + 1, vr.length));

  // Radiateurs : regroupés jusqu'à 3 500 W par circuit.
  const puiss = (g) => Number(g.it.puissance) || TYPES.rad.puissance;
  const rads = chunk(of((t) => t.cat === 'chauffage'), 3500, puiss);
  rads.forEach((g, i) => {
    const w = g.reduce((s, x) => s + puiss(x), 0);
    const spec = w <= 2250 ? { section: 1.5, calibre: 10 } : w <= 3500 ? { section: 1.5, calibre: 16 }
      : w <= 4500 ? { section: 2.5, calibre: 20 } : { section: 4, calibre: 25 };
    add('chauffage', 'Chauffage', g, { ...spec, puissance: w }, i + 1, rads.length);
  });

  for (const g of of((t) => t.cat === 'special')) {
    const t = TYPES[g.it.type];
    add('special', t.label, [g], t.circuit, 1, 1);
    circuits[circuits.length - 1].type = g.it.type;
  }
  return circuits;
}

/** Composition du tableau : différentiels, répartition des circuits, rangées, réserve. */
export function composeTableau(p, circuits) {
  const surface = surfaceHabitable(p);
  const aCirc = circuits.filter((c) => c.typeA);
  const others = [...circuits.filter((c) => !c.typeA)]
    .sort((a, b) => ['eclairage', 'prise'].indexOf(b.cat) - ['eclairage', 'prise'].indexOf(a.cat));
  const nA = Math.max(1, Math.ceil(aCirc.length / MAX_CIRCUITS_PAR_ID));
  const n = Math.max(differentiels(surface || 1).nombre, Math.ceil(circuits.length / MAX_CIRCUITS_PAR_ID), nA + (others.length ? 1 : 0));
  const ids = Array.from({ length: n }, (_, i) => ({ id: 'ID' + (i + 1), type: i < nA ? 'A' : 'AC', circuits: [] }));

  const place = (c, pool) => {
    const free = pool.filter((d) => d.circuits.length < MAX_CIRCUITS_PAR_ID);
    let target;
    if (!free.length) { target = { id: 'ID' + (ids.length + 1), type: c.typeA ? 'A' : 'AC', circuits: [] }; ids.push(target); }
    else {
      // Répartit chaque catégorie (éclairage, prises…) sur des différentiels différents.
      const score = (d) => d.circuits.filter((x) => x.cat === c.cat).length * 100 + d.circuits.length * 10 + (d.type === 'A' && !c.typeA ? 5 : 0);
      target = free.reduce((a, b) => (score(b) < score(a) ? b : a));
    }
    target.circuits.push(c);
  };
  for (const c of aCirc) place(c, ids.filter((d) => d.type === 'A'));
  for (const c of others) place(c, ids);

  for (const d of ids) {
    d.calibre = d.circuits.some((c) => c.calibre >= 32) || d.circuits.reduce((s, c) => s + c.calibre, 0) > 120 ? 63 : 40;
    d.circuits.sort((a, b) => circuits.indexOf(a) - circuits.indexOf(b));
  }

  // Appareillage complémentaire.
  const aux = [];
  for (const c of circuits) {
    if (c.type === 'ce') aux.push({ kind: 'hc', label: 'Contacteur HC', circuitId: c.id, modules: 1 });
    if (c.cat === 'eclairage') {
      const bpRooms = new Set(p.items.filter((it) => it.type === 'bp').map((it) => roomOf(p, it)?.id));
      const roomsInCircuit = new Set(c.items.map((id) => roomOf(p, p.items.find((x) => x.id === id))?.id));
      for (const r of bpRooms) if (roomsInCircuit.has(r)) aux.push({ kind: 'tl', label: 'Télérupteur', circuitId: c.id, modules: 1 });
    }
  }

  // Rangées : une rangée par différentiel (ID + ses circuits + auxiliaires), 13 modules.
  const rows = [];
  for (const d of ids) {
    const mods = [{ kind: 'id', ref: d, modules: 2 }];
    for (const c of d.circuits) {
      mods.push({ kind: 'disj', ref: c, modules: 1 });
      for (const a of aux.filter((x) => x.circuitId === c.id)) mods.push({ kind: a.kind, ref: a, modules: 1 });
    }
    let row = [], used = 0;
    for (const m of mods) {
      if (used + m.modules > MODULES_PAR_RANGEE) { rows.push(row); row = []; used = 0; }
      row.push(m); used += m.modules;
    }
    rows.push(row);
  }
  const used = rows.flat().reduce((s, m) => s + m.modules, 0);
  while (used / (rows.length * MODULES_PAR_RANGEE) > 0.8) rows.push([]);
  const capacite = rows.length * MODULES_PAR_RANGEE;
  return { surface, ids, aux, rows, modules: used, capacite, reserve: (capacite - used) / capacite };
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const DESCENTE = 1.5; // m de câble vertical moyen par point
export const MARGE_CABLE = 1.1;

/** Métré : longueur de câble de chaque circuit, du tableau à chaque point (chemin au plus proche). */
export function metre(p, circuits) {
  const te = p.items.find((it) => it.type === 'tableau') || { x: 0, y: 0 };
  const byId = new Map(p.items.map((it) => [it.id, it]));
  const res = new Map();
  for (const c of circuits) {
    let pos = te, total = 0;
    const rest = c.items.map((id) => byId.get(id)).filter(Boolean);
    while (rest.length) {
      let k = 0;
      for (let i = 1; i < rest.length; i++) if (dist(pos, rest[i]) < dist(pos, rest[k])) k = i;
      total += dist(pos, rest[k]) + DESCENTE;
      pos = rest.splice(k, 1)[0];
    }
    res.set(c.id, total);
  }
  // Commandes : de chaque interrupteur au point lumineux le plus proche de la même pièce.
  for (const it of p.items.filter((x) => TYPES[x.type]?.cat === 'commande')) {
    const room = roomOf(p, it);
    let best = null;
    for (const c of circuits.filter((x) => x.cat === 'eclairage')) {
      for (const id of c.items) {
        const l = byId.get(id);
        if (roomOf(p, l)?.id !== room?.id) continue;
        if (!best || dist(it, l) < best.d) best = { d: dist(it, l), c };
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

  if (!p.rooms.length) E('Dessinez au moins une pièce sur le plan.');
  if (!has('tableau')) W('Placez le tableau électrique sur le plan : il sert de départ au métré des câbles.');

  for (const r of p.rooms) {
    const its = itemsIn(r);
    const n = r.nom || ROOM_TYPES[r.type];
    const pcs = count(its, ['prise']);
    const lum = count(its, ['eclairage']);
    if (!['exterieur'].includes(r.type) && lum === 0) E(`${n} : au moins 1 point d’éclairage est obligatoire.`);
    if (lum > 0 && count(its, ['commande']) === 0 && r.type !== 'exterieur') W(`${n} : aucun interrupteur pour commander l’éclairage.`);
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

  const spec = circuits.filter((c) => c.cat === 'special' && c.calibre === 20).length;
  spec < 3 ? E(`${spec} circuit(s) spécialisé(s) 20 A : il en faut au moins 3 (lave-linge, lave-vaisselle, four…).`) : O(`${spec} circuits spécialisés 20 A.`);
  has('daaf') ? O('Détecteur de fumée présent.') : E('Au moins 1 détecteur de fumée (DAAF) est obligatoire.');
  if (circuits.length) {
    O(`${tab.ids.length} interrupteur(s) différentiel(s) 30 mA dont ${tab.ids.filter((d) => d.type === 'A').length} de type A, ${MAX_CIRCUITS_PAR_ID} circuits max chacun.`);
    tab.reserve >= 0.2 ? O(`Réserve du tableau : ${Math.round(tab.reserve * 100)} % (min. 20 %).`) : E('Réserve du tableau inférieure à 20 %.');
  }
  return out;
}

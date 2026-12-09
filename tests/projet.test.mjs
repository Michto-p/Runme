// Tests du plan : géométrie, circuits, tableau, liaisons, métré, vérifications.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCircuits, composeTableau, metre, verifier, roomOf, surfaceHabitable, normalize, figerTableau, resetAuto, autoLink, MAX_CIRCUITS_PAR_ID } from '../js/projet/model.js';
import { wallsFromRooms, polyArea, pointInPoly, rectPts, nearestWall } from '../js/projet/geom.js';
import { exempleT3 } from '../js/projet/exemple.js';
import { seedData } from '../js/seed.js';
import { TYPES } from '../js/projet/symbols.js';

let n = 0;
const mk = () => 'id' + ++n;
const ex = () => normalize(exempleT3());

test('géométrie : aire et appartenance d’un polygone en L', () => {
  const L = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 4 }, { x: 0, y: 4 }];
  assert.equal(polyArea(L), 12);
  assert.ok(pointInPoly({ x: 1, y: 3 }, L));
  assert.ok(!pointInPoly({ x: 3, y: 3 }, L));
});

test('murs depuis les pièces : cloison commune 10 cm, murs extérieurs 20 cm, bords fusionnés', () => {
  const rooms = [{ id: 'a', pts: rectPts(0, 0, 4, 3) }, { id: 'b', pts: rectPts(4, 0, 3, 3) }];
  const walls = wallsFromRooms(rooms, { makeId: mk });
  const cloison = walls.filter((w) => w.ep === 0.1);
  assert.equal(cloison.length, 1);
  assert.deepEqual([cloison[0].x1, cloison[0].x2], [4, 4]);
  const haut = walls.filter((w) => w.y1 === 0 && w.y2 === 0);
  assert.equal(haut.length, 1); // 0..7 fusionné
  assert.equal(haut[0].x2 - haut[0].x1, 7);
  assert.equal(nearestWall(walls, { x: 4.05, y: 1 }).wall.ep, 0.1);
});

test('ancien format (pièces rectangulaires) converti', () => {
  const p = normalize({ rooms: [{ id: 'r', nom: 'A', type: 'chambre', x: 0, y: 0, w: 3, h: 4 }], items: [] });
  assert.equal(p.rooms[0].pts.length, 4);
  assert.equal(surfaceHabitable(p), 12);
  assert.deepEqual(p.walls, []);
});

test('symbole rattaché à la plus petite pièce qui le contient', () => {
  const p = normalize({ rooms: [{ id: 'a', pts: rectPts(0, 0, 10, 10) }, { id: 'b', pts: rectPts(2, 2, 2, 2) }], items: [] });
  assert.equal(roomOf(p, { x: 3, y: 3 }).id, 'b');
  assert.equal(roomOf(p, { x: 8, y: 8 }).id, 'a');
  assert.equal(roomOf(p, { x: 20, y: 20 }), null);
});

test('exemple T3 : surface, murs, ouvertures, circuits dans les limites', () => {
  const p = ex();
  assert.ok(Math.abs(surfaceHabitable(p) - 80) < 0.01);
  assert.ok(p.walls.length > 8);
  assert.equal(p.openings.length, 14);
  const cs = buildCircuits(p);
  const byId = new Map(p.items.map((i) => [i.id, i]));
  for (const c of cs) {
    const socles = c.items.reduce((s, id) => s + (TYPES[byId.get(id).type].socles || 1), 0);
    if (c.cat === 'eclairage') assert.ok(c.items.length <= 8, c.nom);
    if (c.nom.startsWith('Prises cuisine')) assert.ok(socles <= 6, c.nom);
    else if (c.cat === 'prise') assert.ok(socles <= 8, c.nom);
    if (c.cat === 'chauffage') assert.ok(c.puissance <= 3500, c.nom);
  }
  const onCircuit = new Set(cs.flatMap((c) => c.items));
  for (const it of p.items) {
    const cat = TYPES[it.type].cat;
    assert.equal(onCircuit.has(it.id), ['eclairage', 'prise', 'special', 'chauffage', 'volet'].includes(cat), it.type);
  }
});

test('liaisons : chaque commande de l’exemple pilote au moins un récepteur', () => {
  const p = ex();
  const cmds = p.items.filter((i) => TYPES[i.type].cat === 'commande');
  for (const c of cmds) assert.ok(c.cibles?.length, c.type);
  const vr = p.items.find((i) => i.type === 'cmdvr');
  for (const id of vr.cibles) assert.equal(p.items.find((i) => i.id === id).type, 'vr');
  assert.equal(autoLink(p), 0); // déjà toutes reliées
});

test('tableau automatique : type A, 8 circuits max, réserve 20 %, auxiliaires', () => {
  const p = ex();
  const cs = buildCircuits(p);
  const t = composeTableau(p, cs);
  assert.equal(t.ids.flatMap((d) => d.circuits).length, cs.length);
  for (const d of t.ids) assert.ok(d.circuits.length <= MAX_CIRCUITS_PAR_ID);
  for (const c of cs.filter((x) => x.typeA)) assert.notEqual(t.ids.find((d) => d.circuits.includes(c)).type, 'AC');
  assert.ok(t.reserve >= 0.2);
  assert.ok(t.aux.some((a) => a.kind === 'hc'));
  assert.ok(t.aux.some((a) => a.kind === 'tl'));
  assert.ok(t.rows.flat().some((m) => m.kind === 'extra' && m.ref.label === 'Parafoudre'));
  for (const row of t.rows) assert.ok(row.reduce((s, m) => s + m.modules, 0) <= 13);
});

test('tableau personnalisé : figer, déplacer un circuit, étiquette, revenir en auto', () => {
  const p = ex();
  const before = buildCircuits(p).length;
  figerTableau(p, mk);
  assert.ok(p.diffs.length >= 2);
  assert.equal(p.circuits.length, before);
  assert.ok(p.items.filter((i) => ['pl', 'pc'].includes(i.type)).every((i) => i.circuitId));
  // Déplacer le premier circuit d'éclairage sur le dernier différentiel et le renommer
  const ecl = p.circuits.find((c) => c.cat === 'eclairage');
  const last = p.diffs[p.diffs.length - 1];
  ecl.diffId = last.id; ecl.etiquette = 'Lumières jour';
  const t = composeTableau(p, buildCircuits(p));
  assert.ok(t.manual);
  assert.ok(t.ids.find((d) => d.id === last.id).circuits.some((c) => c.etiquette === 'Lumières jour'));
  // Un nouveau symbole sans circuit reçoit un circuit automatique
  p.items.push({ id: 'new', type: 'pc', x: 1, y: 1 });
  const cs = buildCircuits(p);
  assert.ok(cs.some((c) => c.auto && c.items.includes('new')));
  // Circuit de réserve vide accepté
  p.circuits.push({ id: 'res', nom: 'Réserve', cat: 'prise', section: 2.5, calibre: 20, diffId: last.id });
  assert.ok(composeTableau(p, buildCircuits(p)).ids.find((d) => d.id === last.id).circuits.some((c) => c.id === 'res'));
  resetAuto(p);
  assert.equal(p.diffs, null);
  assert.ok(p.items.every((i) => !i.circuitId));
});

test('vérification : circuit type A sur différentiel AC signalé', () => {
  const p = ex();
  figerTableau(p, mk);
  const plaque = p.circuits.find((c) => c.type === 'plaque');
  const ac = p.diffs.find((d) => d.type === 'AC');
  plaque.diffId = ac.id;
  const cs = buildCircuits(p);
  const v = verifier(p, cs, composeTableau(p, cs));
  assert.ok(v.some((x) => x.level === 'erreur' && x.msg.includes('Plaque')));
});

test('métré : longueur cohérente et liaison de commande comptée', () => {
  const p = normalize({
    rooms: [{ id: 'r', nom: 'P', type: 'chambre', pts: rectPts(0, 0, 10, 10) }],
    items: [{ id: 't', type: 'tableau', x: 0, y: 0 }, { id: 'a', type: 'pc', x: 4, y: 0 }, { id: 'b', type: 'pc', x: 4, y: 3 }],
  });
  const cs = buildCircuits(p);
  assert.equal(metre(p, cs).get(cs[0].id), 11); // (4 + 1,5 + 3 + 1,5) x 1,1
  p.items.push({ id: 'l', type: 'pl', x: 5, y: 5 }, { id: 'i', type: 'int', x: 5, y: 1, cibles: ['l'] });
  const cs2 = buildCircuits(p);
  const ecl = cs2.find((c) => c.cat === 'eclairage');
  // tableau -> point : 10 + 1,5 ; commande -> point : 4 + 1,5 ; x 1,1 = 18,7 -> 19
  assert.equal(metre(p, cs2).get(ecl.id), 19);
});

test('vérifications : exemple conforme, plan vide signalé', () => {
  const p = ex();
  const cs = buildCircuits(p);
  const v = verifier(p, cs, composeTableau(p, cs));
  assert.deepEqual(v.filter((x) => x.level !== 'ok').map((x) => x.msg), []);
  const empty = normalize({ rooms: [{ id: 'r', nom: 'Séjour', type: 'sejour', pts: rectPts(0, 0, 5, 5) }], items: [] });
  const ve = verifier(empty, [], composeTableau(empty, []));
  assert.ok(ve.some((x) => x.level === 'erreur' && x.msg.includes('prise')));
  assert.ok(ve.some((x) => x.msg.includes('détecteur')));
});

test('chaque symbole renvoie vers un ouvrage de la bibliothèque', () => {
  const ids = new Set(seedData().ouvrages.map((o) => o.id));
  for (const [k, t] of Object.entries(TYPES)) if (t.ouvrage) assert.ok(ids.has(t.ouvrage), k);
});

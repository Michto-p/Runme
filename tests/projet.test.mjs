// Tests du plan : circuits automatiques, tableau, métré, vérifications.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoCircuits, composeTableau, metre, verifier, roomOf, surfaceHabitable, MAX_CIRCUITS_PAR_ID } from '../js/projet/model.js';
import { exempleT3 } from '../js/projet/exemple.js';
import { seedData } from '../js/seed.js';
import { TYPES } from '../js/projet/symbols.js';

const ex = exempleT3();

test('symbole rattaché à la plus petite pièce qui le contient', () => {
  const p = { rooms: [{ id: 'a', x: 0, y: 0, w: 10, h: 10 }, { id: 'b', x: 2, y: 2, w: 2, h: 2 }], items: [] };
  assert.equal(roomOf(p, { x: 3, y: 3 }).id, 'b');
  assert.equal(roomOf(p, { x: 8, y: 8 }).id, 'a');
  assert.equal(roomOf(p, { x: 20, y: 20 }), null);
});

test('exemple T3 : surface et circuits respectant les limites', () => {
  assert.ok(Math.abs(surfaceHabitable(ex) - 80) < 0.01);
  const cs = autoCircuits(ex);
  const byId = new Map(ex.items.map((i) => [i.id, i]));
  for (const c of cs) {
    const socles = c.items.reduce((s, id) => s + (TYPES[byId.get(id).type].socles || 1), 0);
    if (c.cat === 'eclairage') assert.ok(c.items.length <= 8, c.nom);
    if (c.nom.startsWith('Prises cuisine')) assert.ok(socles <= 6, c.nom);
    else if (c.cat === 'prise') assert.ok(socles <= 8, c.nom);
    if (c.cat === 'chauffage') assert.ok(c.puissance <= 3500, c.nom);
  }
  // Chaque appareil spécialisé a son propre circuit.
  const spec = cs.filter((c) => c.cat === 'special');
  assert.equal(spec.length, ex.items.filter((i) => TYPES[i.type].cat === 'special').length);
  assert.ok(spec.find((c) => c.type === 'plaque').typeA);
  // Les interrupteurs, RJ45, DAAF et le tableau ne sont sur aucun circuit.
  const onCircuit = new Set(cs.flatMap((c) => c.items));
  for (const it of ex.items) {
    const cat = TYPES[it.type].cat;
    assert.equal(onCircuit.has(it.id), !['commande', 'faible', 'securite', 'tableau'].includes(cat), it.type);
  }
});

test('tableau : différentiels, type A, 8 circuits max, réserve 20 %', () => {
  const cs = autoCircuits(ex);
  const t = composeTableau(ex, cs);
  assert.ok(t.ids.length >= 2);
  const all = t.ids.flatMap((d) => d.circuits);
  assert.equal(all.length, cs.length);
  for (const d of t.ids) assert.ok(d.circuits.length <= MAX_CIRCUITS_PAR_ID);
  for (const c of cs.filter((x) => x.typeA)) assert.equal(t.ids.find((d) => d.circuits.includes(c)).type, 'A');
  assert.ok(t.reserve >= 0.2);
  assert.ok(t.aux.some((a) => a.kind === 'hc'));
  assert.ok(t.aux.some((a) => a.kind === 'tl'));
  for (const row of t.rows) assert.ok(row.reduce((s, m) => s + m.modules, 0) <= 13);
  // Les circuits d'éclairage sont répartis sur des différentiels différents.
  const ecl = t.ids.filter((d) => d.circuits.some((c) => c.cat === 'eclairage'));
  assert.equal(ecl.length, cs.filter((c) => c.cat === 'eclairage').length > 1 ? Math.min(t.ids.length, cs.filter((c) => c.cat === 'eclairage').length) : 1);
});

test('métré : longueur positive et cohérente', () => {
  const p = {
    rooms: [{ id: 'r', nom: 'P', type: 'chambre', x: 0, y: 0, w: 10, h: 10 }],
    items: [{ id: 't', type: 'tableau', x: 0, y: 0 }, { id: 'a', type: 'pc', x: 4, y: 0 }, { id: 'b', type: 'pc', x: 4, y: 3 }],
  };
  const cs = autoCircuits(p);
  const m = metre(p, cs);
  // 4 + 1,5 + 3 + 1,5 = 10 m, x 1,1 = 11 m
  assert.equal(m.get(cs[0].id), 11);
  for (const v of metre(ex, autoCircuits(ex)).values()) assert.ok(v > 0);
});

test('vérifications : exemple conforme, plan vide signalé', () => {
  const cs = autoCircuits(ex);
  const v = verifier(ex, cs, composeTableau(ex, cs));
  assert.deepEqual(v.filter((x) => x.level === 'erreur').map((x) => x.msg), []);
  const empty = { rooms: [{ id: 'r', nom: 'Séjour', type: 'sejour', x: 0, y: 0, w: 5, h: 5 }], items: [] };
  const ve = verifier(empty, [], composeTableau(empty, []));
  assert.ok(ve.some((x) => x.level === 'erreur' && x.msg.includes('prise')));
  assert.ok(ve.some((x) => x.msg.includes('détecteur')));
});

test('chaque symbole renvoie vers un ouvrage de la bibliothèque', () => {
  const ids = new Set(seedData().ouvrages.map((o) => o.id));
  for (const [k, t] of Object.entries(TYPES)) if (t.ouvrage) assert.ok(ids.has(t.ouvrage), k);
});

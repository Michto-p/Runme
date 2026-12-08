// Tests des calculs (prix et électricité) : `node --test tests/`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articleNet, articleVente, ouvrageCalc, docTotals, lineTotal } from '../js/pricing.js';
import { chuteTension, dimensionner, intensite, protectionMax, differentiels } from '../js/calc.js';
import { num, parseCSV } from '../js/utils.js';
import { seedData } from '../js/seed.js';

const S = { coefMateriel: 1.5, tauxHoraire: 50, coutHoraire: 30 };

test('prix article : remise puis coefficient', () => {
  const a = { prixBrut: 100, remise: 20, coef: 0, prixVente: 0 };
  assert.equal(articleNet(a), 80);
  assert.equal(articleVente(a, S), 120);
  assert.equal(articleVente({ ...a, coef: 2 }, S), 160);
  assert.equal(articleVente({ ...a, prixVente: 99 }, S), 99);
});

test('ouvrage = matériel + main d’œuvre', () => {
  const arts = new Map([['a', { id: 'a', prixBrut: 10, remise: 0 }]]);
  const r = ouvrageCalc({ heures: 2, composants: [{ articleId: 'a', qte: 3 }] }, arts, S);
  assert.equal(r.matAchat, 30);
  assert.equal(r.vente, 45 + 100);
  assert.equal(r.cout, 30 + 60);
});

test('totaux devis avec remise et TVA', () => {
  const doc = { remise: 10, tva: 20, lignes: [
    { type: 'titre', designation: 'Cuisine' },
    { type: 'ouvrage', qte: 2, pu: 100, cout: 40, heures: 1 },
    { type: 'libre', qte: 1, pu: 50.555, cout: 0 },
  ] };
  assert.equal(lineTotal(doc.lignes[2]), 50.56);
  const t = docTotals(doc);
  assert.equal(t.brut, 250.56);
  assert.equal(t.remise, 25.06);
  assert.equal(t.ht, 225.5);
  assert.equal(t.tva, 45.1);
  assert.equal(t.ttc, 270.6);
  assert.equal(t.heures, 2);
  assert.equal(t.marge, 225.5 - 80);
});

test('intensité mono et tri', () => {
  assert.ok(Math.abs(intensite({ puissance: 2300 }) - 10) < 1e-9);
  assert.ok(Math.abs(intensite({ puissance: 6928, tri: true }) - 10) < 0.01);
});

test('chute de tension mono 2,5 mm² 20 A 30 m ≈ 4,7 %', () => {
  const r = chuteTension({ courant: 20, longueur: 30, section: 2.5 });
  assert.ok(Math.abs(r.volts - 10.8) < 0.01);
  assert.ok(Math.abs(r.pct - 4.696) < 0.01);
});

test('dimensionnement : protection puis chute de tension', () => {
  // 3 500 W à 10 m : 15,2 A -> 16 A -> 1,5 mm² suffit.
  let r = dimensionner({ courant: 3500 / 230, longueur: 10 });
  assert.equal(r.section, 1.5);
  assert.equal(r.calibre, 16);
  assert.equal(r.limitePar, 'protection');
  // Même charge à 60 m : la chute de tension impose une section plus grosse.
  r = dimensionner({ courant: 3500 / 230, longueur: 60 });
  assert.equal(r.section, 4);
  assert.equal(r.limitePar, 'chute de tension');
  // Éclairage limité à 3 %.
  r = dimensionner({ courant: 10, longueur: 40, limitePct: 3 });
  assert.ok(r.chute.pct <= 3);
  // Aluminium : section mini 10 mm² et calibre réduit.
  assert.equal(protectionMax(10, true), 32);
  assert.ok(dimensionner({ courant: 30, longueur: 20, alu: true }).section >= 10);
});

test('différentiels selon la surface', () => {
  assert.equal(differentiels(30).nombre, 1);
  assert.equal(differentiels(80).nombre, 2);
  assert.equal(differentiels(140).nombre, 3);
});

test('saisie des nombres à la française', () => {
  assert.equal(num('1 234,50'), 1234.5);
  assert.equal(num('12.5'), 12.5);
  assert.equal(num(''), 0);
});

test('CSV point-virgule avec guillemets', () => {
  const rows = parseCSV('Ref;Désignation;Prix\r\nA1;"Câble ""spécial"";3G";1,5\nB2;Prise;4\n');
  assert.deepEqual(rows, [['Ref', 'Désignation', 'Prix'], ['A1', 'Câble "spécial";3G', '1,5'], ['B2', 'Prise', '4']]);
});

test('les ouvrages de départ référencent des articles existants', () => {
  const d = seedData();
  const ids = new Set(d.articles.map((a) => a.id));
  for (const o of d.ouvrages) for (const c of o.composants) assert.ok(ids.has(c.articleId), `${o.nom} → ${c.articleId}`);
});

// Stockage local (navigateur) : tout fonctionne hors ligne, sans compte ni abonnement.
import { seedData, seedLibrary, SEED_VERSION } from './seed.js';
import { articleNet, articleVente, ouvrageCalc } from './pricing.js';
import { debounce, today, addDays, uid } from './utils.js';

const KEY = 'volta.data.v1';
const OLD_KEY = 'runme.data.v1'; // ancien nom de l'appli
let data;

export function load() {
  try { data = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY)); } catch { data = null; }
  if (!data || !data.settings) data = seedData();
  const def = seedData();
  data.settings = { ...def.settings, ...data.settings };
  for (const k of ['articles', 'ouvrages', 'clients', 'devis', 'factures', 'projets']) data[k] ||= [];
  data.counters ||= {};
  if ((data.version || 1) < SEED_VERSION) {
    // Ajoute les nouveaux articles et ouvrages livrés avec la mise à jour, sans toucher aux existants.
    const lib = seedLibrary();
    for (const k of ['articles', 'ouvrages']) {
      const ids = new Set(data[k].map((x) => x.id));
      for (const x of lib[k]) if (!ids.has(x.id)) data[k].push(x);
    }
    data.version = SEED_VERSION;
  }
  saveNow();
  return data;
}

export const db = () => data;

export function saveNow() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    alert('Impossible d’enregistrer : stockage du navigateur plein. Allégez le logo ou exportez une sauvegarde.');
  }
}
export const save = debounce(saveNow, 250);
window.addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => document.hidden && saveNow());

export function replaceAll(newData) {
  data = newData;
  saveNow();
  load();
}

export function resetAll() {
  data = seedData();
  saveNow();
}

export function nextNumero(kind) {
  const y = new Date().getFullYear();
  const key = kind + y;
  data.counters[key] = (data.counters[key] || 0) + 1;
  return `${kind === 'devis' ? 'D' : 'F'}-${y}-${String(data.counters[key]).padStart(4, '0')}`;
}

export const articlesById = () => new Map(data.articles.map((a) => [a.id, a]));
export const clientById = (id) => data.clients.find((c) => c.id === id);
export const clientName = (id) => {
  const c = clientById(id);
  return c ? (c.societe || [c.prenom, c.nom].filter(Boolean).join(' ') || 'Sans nom') : '—';
};

export const vente = (a) => articleVente(a, data.settings);
export const ouvrage = (o) => ouvrageCalc(o, articlesById(), data.settings);

/** Crée une ligne de devis à partir d'un ouvrage ou d'un article (prix figés au moment de l'ajout). */
export function lineFrom(type, item) {
  if (type === 'ouvrage') {
    const c = ouvrage(item);
    return { id: uid(), type, refId: item.id, ref: '', designation: item.nom, unite: item.unite || 'u', qte: 1,
      pu: round(c.vente), cout: c.cout, heures: c.heures };
  }
  const net = articleNet(item);
  return { id: uid(), type, refId: item.id, ref: item.ref, designation: item.designation, unite: item.unite || 'u', qte: 1,
    pu: round(vente(item)), cout: net, heures: 0 };
}
const round = (n) => Math.round(n * 100) / 100;

export function newDevis(clientId = '') {
  const s = data.settings;
  const d = {
    id: uid(), numero: nextNumero('devis'), date: today(), validite: addDays(today(), s.validiteJours),
    clientId, objet: '', chantier: '', lignes: [], remise: 0, tva: Number(s.tva), statut: 'brouillon',
    notes: s.conditions, createdAt: Date.now(),
  };
  data.devis.unshift(d);
  saveNow();
  return d;
}

export function newFacture(fields = {}) {
  const s = data.settings;
  const f = {
    id: uid(), numero: nextNumero('facture'), date: today(), echeance: addDays(today(), s.delaiPaiement),
    clientId: '', objet: '', chantier: '', lignes: [], remise: 0, tva: Number(s.tva), statut: 'impayee',
    type: 'facture', devisId: '', notes: '', payeeLe: '', createdAt: Date.now(), ...fields,
  };
  data.factures.unshift(f);
  saveNow();
  return f;
}

// Calculs de prix : fonctions pures, testées dans tests/.
import { round2 } from './utils.js';

/** Prix d'achat net = tarif brut fournisseur - remise. */
export const articleNet = (a) => (Number(a.prixBrut) || 0) * (1 - (Number(a.remise) || 0) / 100);

/** Prix de vente HT : prix forcé, sinon net x coefficient (de l'article ou général). */
export const articleVente = (a, settings) => {
  if (Number(a.prixVente) > 0) return Number(a.prixVente);
  const coef = Number(a.coef) > 0 ? Number(a.coef) : Number(settings.coefMateriel) || 1;
  return articleNet(a) * coef;
};

/**
 * Un ouvrage = des articles + un temps de main d'œuvre.
 * Renvoie le coût de revient, le prix de vente et le détail.
 */
export function ouvrageCalc(o, articlesById, settings) {
  let matAchat = 0, matVente = 0;
  for (const c of o.composants || []) {
    const a = articlesById.get(c.articleId);
    if (!a) continue;
    matAchat += articleNet(a) * (Number(c.qte) || 0);
    matVente += articleVente(a, settings) * (Number(c.qte) || 0);
  }
  const heures = Number(o.heures) || 0;
  const moCout = heures * (Number(settings.coutHoraire) || 0);
  const moVente = heures * (Number(settings.tauxHoraire) || 0);
  const calcule = matVente + moVente;
  return {
    matAchat, matVente, moCout, moVente, heures,
    cout: matAchat + moCout,
    vente: Number(o.prixVente) > 0 ? Number(o.prixVente) : calcule,
    calcule,
  };
}

export const lineTotal = (l) => (l.type === 'titre' ? 0 : round2((Number(l.qte) || 0) * (Number(l.pu) || 0)));

/** Totaux d'un devis ou d'une facture. */
export function docTotals(doc) {
  let brut = 0, cout = 0, heures = 0;
  for (const l of doc.lignes || []) {
    if (l.type === 'titre') continue;
    const q = Number(l.qte) || 0;
    brut += lineTotal(l);
    cout += q * (Number(l.cout) || 0);
    heures += q * (Number(l.heures) || 0);
  }
  brut = round2(brut);
  const remise = round2(brut * (Number(doc.remise) || 0) / 100);
  const ht = round2(brut - remise);
  const tva = round2(ht * (Number(doc.tva) || 0) / 100);
  const ttc = round2(ht + tva);
  const marge = round2(ht - cout);
  return {
    brut, remise, ht, tva, ttc, heures: round2(heures), cout: round2(cout), marge,
    margePct: ht > 0 ? (marge / ht) * 100 : 0,
  };
}

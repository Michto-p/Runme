// Calculs électriques (fonctions pures). Valeurs usuelles basse tension.
// À vérifier selon le mode de pose, la température et la norme NF C 15-100 en vigueur.

export const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
export const CALIBRES = [2, 6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400];

// Calibre max du disjoncteur par section (cuivre, PVC, pose encastrée, usage habitat/petit tertiaire).
const PROT_CU = { 1.5: 16, 2.5: 20, 4: 25, 6: 32, 10: 50, 16: 63, 25: 80, 35: 100, 50: 125, 70: 160, 95: 200, 120: 250, 150: 250, 185: 315, 240: 400 };

export const RHO = { cu: 0.0225, al: 0.036 }; // résistivité en service (Ω·mm²/m), guide UTE C 15-105
const LAMBDA = 0.00008; // réactance linéique (Ω/m)
const U0 = 230;

/** Calibre de protection max admis pour une section. */
export function protectionMax(section, alu = false) {
  const cu = PROT_CU[section] || 0;
  if (!alu) return cu;
  // L'aluminium admet environ 78 % de l'intensité du cuivre : on retient le calibre standard inférieur.
  const lim = cu * 0.78;
  return [...CALIBRES].reverse().find((c) => c <= lim) || 0;
}

/** Intensité (A) à partir d'une puissance (W). */
export function intensite({ puissance, tri = false, cosphi = 1, tension }) {
  const U = tension || (tri ? 400 : 230);
  const cos = cosphi > 0 ? cosphi : 1;
  return tri ? puissance / (Math.sqrt(3) * U * cos) : puissance / (U * cos);
}

/** Chute de tension : u = b (ρ L / S · cosφ + λ L · sinφ) Ib ; b = 2 en mono, 1 en tri. */
export function chuteTension({ courant, longueur, section, cosphi = 1, tri = false, alu = false }) {
  const cos = Math.min(Math.max(cosphi || 1, 0), 1);
  const sin = Math.sqrt(1 - cos * cos);
  const b = tri ? 1 : 2;
  const rho = alu ? RHO.al : RHO.cu;
  const u = b * ((rho * longueur) / section * cos + LAMBDA * longueur * sin) * courant;
  return { volts: u, pct: (u / U0) * 100 };
}

export const calibreMini = (courant) => CALIBRES.find((c) => c >= courant) || null;

/**
 * Plus petite section qui respecte à la fois la protection et la chute de tension.
 * limitePct : 3 % pour l'éclairage, 5 % pour les autres usages (réseau public BT).
 */
export function dimensionner({ courant, longueur, cosphi = 1, tri = false, alu = false, limitePct = 5 }) {
  const calibre = calibreMini(courant);
  if (!calibre) return { erreur: 'Intensité trop élevée pour ce calcul simplifié.' };
  for (const s of SECTIONS) {
    if (alu && s < 10) continue;
    const pmax = protectionMax(s, alu);
    if (pmax < calibre) continue;
    const ct = chuteTension({ courant, longueur, section: s, cosphi, tri, alu });
    if (ct.pct <= limitePct) {
      const sectionProtection = SECTIONS.find((x) => (!alu || x >= 10) && protectionMax(x, alu) >= calibre);
      return {
        section: s,
        calibre,
        chute: ct,
        limitePar: s > sectionProtection ? 'chute de tension' : 'protection',
      };
    }
  }
  return { erreur: 'Aucune section standard ne convient : réduire la longueur ou revoir l’installation.' };
}

/** Circuits types en habitation (repères usuels NF C 15-100). */
export const CIRCUITS = [
  { usage: 'Éclairage', section: '1,5 mm²', protection: '16 A', remarque: '8 points lumineux max par circuit' },
  { usage: 'Prises 16 A', section: '1,5 mm²', protection: '16 A', remarque: '8 socles max' },
  { usage: 'Prises 16 A', section: '2,5 mm²', protection: '20 A', remarque: '12 socles max' },
  { usage: 'Volets roulants', section: '1,5 mm²', protection: '16 A', remarque: '' },
  { usage: 'VMC', section: '1,5 mm²', protection: '2 A', remarque: 'Circuit dédié' },
  { usage: 'Lave-linge, lave-vaisselle, sèche-linge, four', section: '2,5 mm²', protection: '20 A', remarque: '1 circuit spécialisé par appareil, différentiel type A pour lave-linge' },
  { usage: 'Congélateur', section: '2,5 mm²', protection: '20 A', remarque: 'Conseillé sur différentiel haute immunité' },
  { usage: 'Chauffe-eau électrique', section: '2,5 mm²', protection: '20 A', remarque: 'Avec contacteur heures creuses si besoin' },
  { usage: 'Plaque de cuisson (mono)', section: '6 mm²', protection: '32 A', remarque: 'Différentiel type A' },
  { usage: 'Plaque de cuisson (tri)', section: '2,5 mm²', protection: '20 A', remarque: '' },
  { usage: 'Radiateurs ≤ 2 250 W', section: '1,5 mm²', protection: '10 A', remarque: '' },
  { usage: 'Radiateurs ≤ 3 500 W', section: '1,5 mm²', protection: '16 A', remarque: '' },
  { usage: 'Radiateurs ≤ 4 500 W', section: '2,5 mm²', protection: '20 A', remarque: '' },
  { usage: 'Borne de recharge 7,4 kW', section: '10 mm²', protection: '40 A', remarque: 'Différentiel type A-EV ou B selon borne' },
];

/** Nombre d'interrupteurs différentiels 30 mA selon la surface du logement. */
export function differentiels(surface) {
  if (surface <= 35) return { nombre: 1, calibre: '25 A', detail: '1 interrupteur différentiel 25 A type AC + 1 type A conseillé' };
  if (surface <= 100) return { nombre: 2, calibre: '40 A', detail: '2 interrupteurs différentiels 40 A (au moins 1 type A pour lave-linge et plaques)' };
  return { nombre: 3, calibre: '40 A', detail: '3 interrupteurs différentiels 40 A (au moins 1 type A)' };
}

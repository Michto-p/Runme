// Symboles électriques posés sur le plan (inspirés des symboles normalisés français).
// cat : eclairage | commande | prise | special | chauffage | volet | faible | securite | tableau

export const TYPES = {
  pl:      { label: 'Point lumineux (DCL)', cat: 'eclairage', ouvrage: 'o-p-dcl' },
  applique:{ label: 'Applique', cat: 'eclairage', ouvrage: 'o-p-applique' },
  spot:    { label: 'Spot encastré', cat: 'eclairage', ouvrage: 'o-p-spot' },
  int:     { label: 'Interrupteur simple', cat: 'commande', ouvrage: 'o-p-int' },
  vv:      { label: 'Interrupteur va-et-vient', cat: 'commande', ouvrage: 'o-p-vv' },
  bp:      { label: 'Bouton poussoir (télérupteur)', cat: 'commande', ouvrage: 'o-p-bp' },
  pc:      { label: 'Prise 16 A', cat: 'prise', socles: 1, ouvrage: 'o-p-pc' },
  pc2:     { label: 'Prise double 16 A', cat: 'prise', socles: 2, ouvrage: 'o-p-pc2' },
  ll:      { label: 'Lave-linge', short: 'LL', cat: 'special', circuit: { section: 2.5, calibre: 20, typeA: true }, ouvrage: 'o-p-pcs' },
  lv:      { label: 'Lave-vaisselle', short: 'LV', cat: 'special', circuit: { section: 2.5, calibre: 20 }, ouvrage: 'o-p-pcs' },
  sl:      { label: 'Sèche-linge', short: 'SL', cat: 'special', circuit: { section: 2.5, calibre: 20 }, ouvrage: 'o-p-pcs' },
  four:    { label: 'Four', short: 'F', cat: 'special', circuit: { section: 2.5, calibre: 20 }, ouvrage: 'o-p-pcs' },
  cong:    { label: 'Congélateur', short: 'CG', cat: 'special', circuit: { section: 2.5, calibre: 20 }, ouvrage: 'o-p-pcs' },
  plaque:  { label: 'Plaque de cuisson', short: '32', cat: 'special', circuit: { section: 6, calibre: 32, typeA: true }, ouvrage: 'o-p-32' },
  ce:      { label: 'Chauffe-eau', short: 'CE', cat: 'special', circuit: { section: 2.5, calibre: 20 }, ouvrage: 'o-p-sortie' },
  vmc:     { label: 'VMC', short: 'VMC', cat: 'special', circuit: { section: 1.5, calibre: 2 }, ouvrage: 'o-p-sortie' },
  irve:    { label: 'Borne de recharge (IRVE)', short: 'VE', cat: 'special', circuit: { section: 10, calibre: 40, typeA: true }, ouvrage: 'o-p-irve' },
  rad:     { label: 'Radiateur', cat: 'chauffage', ouvrage: 'o-p-sortie', puissance: 1500 },
  vr:      { label: 'Volet roulant', short: 'VR', cat: 'volet', ouvrage: 'o-p-sortie' },
  rj45:    { label: 'Prise RJ45', short: 'RJ', cat: 'faible', ouvrage: 'o-p-rj45' },
  tv:      { label: 'Prise TV', short: 'TV', cat: 'faible', ouvrage: 'o-p-tv' },
  daaf:    { label: 'Détecteur de fumée', short: 'D', cat: 'securite', ouvrage: 'o-daaf' },
  tableau: { label: 'Tableau électrique', short: 'TE', cat: 'tableau' },
};

export const PALETTE_GROUPS = [
  ['Éclairage', ['pl', 'applique', 'spot', 'int', 'vv', 'bp']],
  ['Prises', ['pc', 'pc2', 'rj45', 'tv']],
  ['Spécialisés', ['ll', 'lv', 'sl', 'four', 'cong', 'plaque', 'ce', 'vmc', 'irve']],
  ['Autres', ['rad', 'vr', 'daaf', 'tableau']],
];

export const CIRCUIT_COLORS = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#ea580c', '#4f46e5', '#be123c', '#0d9488'];

const txt = (t, y = 3, size = 8) => `<text y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="currentColor" stroke="none">${t}</text>`;
const prise = 'M-9 -1 A9 9 0 0 0 9 -1 Z M0 -1 V-9 M-5 -9 H5';

/** Dessin du symbole centré en (0,0), environ 22 px. `currentColor` = couleur du circuit. */
export function glyph(type) {
  const t = TYPES[type] || {};
  switch (type) {
    case 'pl': return '<circle r="8" fill="#fff"/><path d="M-5.6 -5.6 L5.6 5.6 M5.6 -5.6 L-5.6 5.6"/>';
    case 'applique': return '<circle r="8" fill="#fff"/><path d="M-5.6 -5.6 L5.6 5.6 M5.6 -5.6 L-5.6 5.6 M-9 11 H9"/>';
    case 'spot': return '<circle r="6" fill="#fff"/><circle r="2.5" fill="currentColor"/>';
    case 'int': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8"/>';
    case 'vv': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8 M-3 3 L-11 11 L-14 8"/>';
    case 'bp': return '<circle r="6.5" fill="#fff"/><circle r="2.5" fill="currentColor"/>';
    case 'pc': return `<path d="${prise}" fill="#fff"/>`;
    case 'pc2': return `<path d="${prise}" fill="#fff"/><path d="M-6 4 A6 6 0 0 0 6 4" fill="none"/>`;
    case 'rad': return '<rect x="-12" y="-6" width="24" height="12" fill="#fff"/><path d="M-6 -6 V6 M0 -6 V6 M6 -6 V6"/>';
    case 'tableau': return '<rect x="-15" y="-10" width="30" height="20" rx="2" fill="#111827" stroke="#111827"/><text y="4" text-anchor="middle" font-size="10" font-weight="800" fill="#fbbf24" stroke="none">TE</text>';
    case 'daaf': return `<rect x="-8" y="-8" width="16" height="16" rx="8" fill="#fff"/>${txt('D')}`;
    case 'rj45': return `<path d="M-9 6 L0 -9 L9 6 Z" fill="#fff"/>${txt('RJ', 4, 6.5)}`;
    default:
      if (t.cat === 'special' && ['ll', 'lv', 'sl', 'four', 'cong', 'plaque'].includes(type)) {
        return `<path d="${prise}" fill="#fff"/>${txt(t.short, 7.5, 7)}`;
      }
      return `<rect x="-10" y="-8" width="20" height="16" rx="3" fill="#fff"/>${txt(t.short || '?', 3, t.short?.length > 2 ? 6.5 : 8)}`;
  }
}

// Symboles électriques posés sur le plan (inspirés des symboles normalisés français).
// cat : eclairage | commande | prise | special | chauffage | volet | faible | securite | tableau | divers
// layer : calque d'affichage.

const sp = (section, calibre, typeA = false) => ({ section, calibre, typeA });

export const TYPES = {
  // Éclairage
  pl:        { label: 'Point lumineux (DCL)', short: 'Point lum.', cat: 'eclairage', ouvrage: 'o-p-dcl' },
  applique:  { label: 'Applique murale', short: 'Applique', cat: 'eclairage', ouvrage: 'o-p-applique' },
  spot:      { label: 'Spot encastré', short: 'Spot', cat: 'eclairage', ouvrage: 'o-p-spot' },
  reglette:  { label: 'Réglette / ruban LED', short: 'Réglette', cat: 'eclairage', ouvrage: 'o-p-reglette' },
  hublot:    { label: 'Éclairage extérieur (hublot)', short: 'Extérieur', cat: 'eclairage', ouvrage: 'o-p-hublot' },
  // Commandes
  int:       { label: 'Interrupteur simple allumage', short: 'Inter.', cat: 'commande', ouvrage: 'o-p-int' },
  int2:      { label: 'Interrupteur double allumage', short: 'Double', cat: 'commande', ouvrage: 'o-p-int2' },
  vv:        { label: 'Interrupteur va-et-vient', short: 'Va-et-vient', cat: 'commande', ouvrage: 'o-p-vv' },
  bp:        { label: 'Bouton poussoir (télérupteur)', short: 'Poussoir', cat: 'commande', ouvrage: 'o-p-bp' },
  var:       { label: 'Variateur', short: 'Variateur', cat: 'commande', ouvrage: 'o-p-var' },
  det:       { label: 'Détecteur de mouvement', short: 'Détecteur', cat: 'commande', ouvrage: 'o-p-det' },
  cmdvr:     { label: 'Commande de volet roulant', short: 'Cde volet', cat: 'commande', ouvrage: 'o-p-cmdvr' },
  // Prises
  pc:        { label: 'Prise 16 A', short: 'Prise', cat: 'prise', socles: 1, ouvrage: 'o-p-pc' },
  pc2:       { label: 'Prise double 16 A', short: 'Prise ×2', cat: 'prise', socles: 2, ouvrage: 'o-p-pc2' },
  pc3:       { label: 'Prise triple 16 A', short: 'Prise ×3', cat: 'prise', socles: 3, ouvrage: 'o-p-pc3' },
  pcc:       { label: 'Prise commandée', short: 'Commandée', cat: 'prise', socles: 1, ouvrage: 'o-p-pc' },
  pce:       { label: 'Prise extérieure étanche', short: 'Ext. IP55', cat: 'prise', socles: 1, ouvrage: 'o-p-pce' },
  hotte:     { label: 'Hotte (prise)', short: 'Hotte', cat: 'prise', socles: 1, ouvrage: 'o-p-pc' },
  // Électroménager et circuits spécialisés
  ll:        { label: 'Lave-linge', short: 'Lave-linge', abbr: 'LL', cat: 'special', circuit: sp(2.5, 20, true), ouvrage: 'o-p-pcs' },
  lv:        { label: 'Lave-vaisselle', short: 'Lave-vaiss.', abbr: 'LV', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-pcs' },
  sl:        { label: 'Sèche-linge', short: 'Sèche-linge', abbr: 'SL', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-pcs' },
  four:      { label: 'Four', short: 'Four', abbr: 'F', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-pcs' },
  cong:      { label: 'Congélateur', short: 'Congél.', abbr: 'CG', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-pcs' },
  plaque:    { label: 'Plaque de cuisson', short: 'Plaque', abbr: '32', cat: 'special', circuit: sp(6, 32, true), ouvrage: 'o-p-32' },
  ce:        { label: 'Chauffe-eau', short: 'Chauffe-eau', abbr: 'CE', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-sortie' },
  vmc:       { label: 'VMC', short: 'VMC', abbr: 'VMC', cat: 'special', circuit: sp(1.5, 2), ouvrage: 'o-p-sortie' },
  irve:      { label: 'Borne de recharge (IRVE)', short: 'Borne VE', abbr: 'VE', cat: 'special', circuit: sp(10, 40, true), ouvrage: 'o-p-irve' },
  clim:      { label: 'Climatisation', short: 'Clim', abbr: 'CL', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-sortie' },
  pac:       { label: 'Pompe à chaleur', short: 'PAC', abbr: 'PAC', cat: 'special', circuit: sp(6, 32), ouvrage: 'o-p-sortie' },
  portail:   { label: 'Portail motorisé', short: 'Portail', abbr: 'PO', cat: 'special', circuit: sp(1.5, 16), ouvrage: 'o-p-sortie' },
  piscine:   { label: 'Pompe de piscine', short: 'Piscine', abbr: 'PI', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-sortie' },
  libre:     { label: 'Appareil libre', short: 'Libre', abbr: '?', cat: 'special', circuit: sp(2.5, 20), ouvrage: 'o-p-sortie', custom: true },
  // Chauffage, volets
  rad:       { label: 'Radiateur', short: 'Radiateur', cat: 'chauffage', ouvrage: 'o-p-sortie', puissance: 1500 },
  ssv:       { label: 'Sèche-serviettes', short: 'Sèche-serv.', cat: 'chauffage', ouvrage: 'o-p-sortie', puissance: 750 },
  thermo:    { label: 'Thermostat d’ambiance', short: 'Thermostat', abbr: 'TH', cat: 'faible', ouvrage: 'o-p-thermo' },
  vr:        { label: 'Volet roulant', short: 'Volet', abbr: 'VR', cat: 'volet', ouvrage: 'o-p-sortie' },
  // Courants faibles
  rj45:      { label: 'Prise RJ45', short: 'RJ45', cat: 'faible', ouvrage: 'o-p-rj45' },
  tv:        { label: 'Prise TV', short: 'TV', abbr: 'TV', cat: 'faible', ouvrage: 'o-p-tv' },
  sonnette:  { label: 'Sonnette', short: 'Sonnette', abbr: 'SO', cat: 'faible', ouvrage: 'o-p-sonnette' },
  visio:     { label: 'Visiophone / interphone', short: 'Visiophone', abbr: 'VI', cat: 'faible', ouvrage: 'o-p-visio' },
  coffcom:   { label: 'Tableau de communication', short: 'Coffret com.', abbr: 'COM', cat: 'faible', ouvrage: 'o-p-coffcom' },
  // Sécurité, divers
  daaf:      { label: 'Détecteur de fumée', short: 'DAAF', abbr: 'D', cat: 'securite', ouvrage: 'o-daaf' },
  alarme:    { label: 'Centrale / sirène d’alarme', short: 'Alarme', abbr: 'AL', cat: 'securite' },
  deriv:     { label: 'Boîte de dérivation', short: 'Dérivation', cat: 'divers' },
  tableau:   { label: 'Tableau électrique', short: 'Tableau', abbr: 'TE', cat: 'tableau' },
};

/** Catégorie -> calque. */
export const CAT_LAYER = {
  eclairage: 'eclairage', commande: 'eclairage', prise: 'prises', special: 'special', chauffage: 'chauffage',
  volet: 'chauffage', faible: 'faibles', securite: 'securite', divers: 'securite', tableau: 'special',
};

export const LAYERS = [
  ['archi', 'Murs, portes, fenêtres'],
  ['cotes', 'Cotes'],
  ['pieces', 'Pièces'],
  ['eclairage', 'Éclairage et commandes'],
  ['liaisons', 'Liaisons commande → récepteur'],
  ['prises', 'Prises'],
  ['special', 'Électroménager et tableau'],
  ['chauffage', 'Chauffage et volets'],
  ['faibles', 'Courants faibles'],
  ['securite', 'Sécurité et divers'],
];

export const OPENINGS = {
  porte:   { label: 'Porte', largeur: 0.83 },
  porte2:  { label: 'Porte double', largeur: 1.4 },
  fenetre: { label: 'Fenêtre', largeur: 1.2 },
  pfenetre:{ label: 'Porte-fenêtre', largeur: 1.6 },
  baie:    { label: 'Baie coulissante', largeur: 2.4 },
  garage:  { label: 'Porte de garage', largeur: 2.4 },
};

/** Palette rangée par onglets. */
export const PALETTE = [
  ['archi', 'Architecture', ['mur', 'piece', 'poly', 'porte', 'porte2', 'fenetre', 'pfenetre', 'baie', 'garage']],
  ['eclairage', 'Éclairage', ['pl', 'applique', 'spot', 'reglette', 'hublot']],
  ['commande', 'Commandes', ['int', 'int2', 'vv', 'bp', 'var', 'det', 'cmdvr']],
  ['prise', 'Prises', ['pc', 'pc2', 'pc3', 'pcc', 'pce', 'hotte']],
  ['special', 'Électroménager', ['ll', 'lv', 'sl', 'four', 'cong', 'plaque', 'ce', 'vmc', 'irve', 'clim', 'pac', 'portail', 'piscine', 'libre']],
  ['chauffage', 'Chauffage & volets', ['rad', 'ssv', 'thermo', 'vr']],
  ['faible', 'Communication', ['rj45', 'tv', 'sonnette', 'visio', 'coffcom']],
  ['divers', 'Sécurité & divers', ['daaf', 'alarme', 'deriv', 'tableau']],
];

export const ARCHI_TOOLS = {
  mur: 'Mur', piece: 'Pièce rectangle', poly: 'Pièce libre',
  ...Object.fromEntries(Object.entries(OPENINGS).map(([k, v]) => [k, v.label])),
};

export const CIRCUIT_COLORS = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#ea580c', '#4f46e5', '#be123c', '#0d9488'];

/** Une commande peut piloter ces récepteurs. */
export const isReceiver = (type) => ['eclairage', 'volet'].includes(TYPES[type]?.cat) || type === 'pcc' || ['portail', 'vmc', 'libre'].includes(type);
export const isCommand = (type) => TYPES[type]?.cat === 'commande';

const txt = (t, y = 3, size = 8) => `<text y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="currentColor" stroke="none">${t}</text>`;
const PRISE = 'M-9 -1 A9 9 0 0 0 9 -1 Z M0 -1 V-9 M-5 -9 H5';

/** Dessin du symbole centré en (0,0), environ 22 px. `currentColor` = couleur du circuit. */
export function glyph(type) {
  const t = TYPES[type] || {};
  switch (type) {
    case 'pl': return '<circle r="8" fill="#fff"/><path d="M-5.6 -5.6 L5.6 5.6 M5.6 -5.6 L-5.6 5.6"/>';
    case 'applique': return '<circle r="8" fill="#fff"/><path d="M-5.6 -5.6 L5.6 5.6 M5.6 -5.6 L-5.6 5.6 M-9 11 H9"/>';
    case 'hublot': return '<circle r="8" fill="#fff"/><path d="M-5.6 -5.6 L5.6 5.6 M5.6 -5.6 L-5.6 5.6"/><circle r="11"/>';
    case 'spot': return '<circle r="6" fill="#fff"/><circle r="2.5" fill="currentColor"/>';
    case 'reglette': return '<rect x="-13" y="-4" width="26" height="8" fill="#fff"/><path d="M-13 0 H13"/>';
    case 'int': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8"/>';
    case 'int2': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8 M7 -7 L10 -4"/>';
    case 'vv': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8 M-3 3 L-11 11 L-14 8"/>';
    case 'var': return '<circle r="4" fill="#fff"/><path d="M3 -3 L11 -11 L14 -8 M-6 -12 L6 0"/>';
    case 'bp': return '<circle r="6.5" fill="#fff"/><circle r="2.5" fill="currentColor"/>';
    case 'det': return '<path d="M-9 6 A10 10 0 0 1 9 6 Z" fill="#fff"/><path d="M-4 -6 L0 -12 L4 -6"/>';
    case 'cmdvr': return '<rect x="-7" y="-9" width="14" height="18" rx="2" fill="#fff"/><path d="M-3 -2 L0 -6 L3 -2 M-3 2 L0 6 L3 2"/>';
    case 'pc': case 'hotte': return `<path d="${PRISE}" fill="#fff"/>${type === 'hotte' ? txt('H', 7.5, 7) : ''}`;
    case 'pc2': return `<path d="${PRISE}" fill="#fff"/><path d="M-6 4 A6 6 0 0 0 6 4" fill="none"/>`;
    case 'pc3': return `<path d="${PRISE}" fill="#fff"/><path d="M-6 4 A6 6 0 0 0 6 4 M-3.5 8 A3.5 3.5 0 0 0 3.5 8" fill="none"/>`;
    case 'pcc': return `<path d="${PRISE}" fill="#fff"/><path d="M5 -5 L12 -12 L15 -9"/>`;
    case 'pce': return `<path d="${PRISE}" fill="#fff"/><path d="M-12 -1 H12"/>${txt('IP', 7.5, 6.5)}`;
    case 'rad': return '<rect x="-12" y="-6" width="24" height="12" fill="#fff"/><path d="M-6 -6 V6 M0 -6 V6 M6 -6 V6"/>';
    case 'ssv': return '<rect x="-7" y="-11" width="14" height="22" fill="#fff"/><path d="M-7 -5 H7 M-7 0 H7 M-7 5 H7"/>';
    case 'tableau': return '<rect x="-15" y="-10" width="30" height="20" rx="2" fill="#111827" stroke="#111827"/><text y="4" text-anchor="middle" font-size="10" font-weight="800" fill="#fbbf24" stroke="none">TE</text>';
    case 'daaf': return `<rect x="-8" y="-8" width="16" height="16" rx="8" fill="#fff"/>${txt('D')}`;
    case 'rj45': return `<path d="M-9 6 L0 -9 L9 6 Z" fill="#fff"/>${txt('RJ', 4, 6.5)}`;
    case 'deriv': return '<rect x="-6" y="-6" width="12" height="12" fill="#fff"/><path d="M-6 -6 L6 6 M6 -6 L-6 6"/>';
    default:
      if (t.cat === 'special' && t.circuit && ['ll', 'lv', 'sl', 'four', 'cong', 'plaque'].includes(type)) {
        return `<path d="${PRISE}" fill="#fff"/>${txt(t.abbr, 7.5, 7)}`;
      }
      return `<rect x="-11" y="-8" width="22" height="16" rx="3" fill="#fff"/>${txt(t.abbr || '?', 3, (t.abbr || '').length > 2 ? 6.5 : 8)}`;
  }
}

/** Petite icône pour les outils d'architecture. */
export function archiIcon(tool) {
  switch (tool) {
    case 'mur': return '<path d="M-13 -4 H13 V4 H-13 Z" fill="#374151" stroke="none"/>';
    case 'piece': return '<rect x="-12" y="-9" width="24" height="18" fill="#fef9c3"/>';
    case 'poly': return '<path d="M-12 -10 H2 V-2 H12 V10 H-12 Z" fill="#e0f2fe"/>';
    case 'porte': return '<path d="M-12 8 H-9 M9 8 H12 M-9 8 V-10 M-9 -10 A18 18 0 0 1 9 8" fill="none"/>';
    case 'porte2': return '<path d="M-13 8 H-11 M11 8 H13 M-11 8 V-3 M11 8 V-3 M-11 -3 A11 11 0 0 1 0 8 M11 -3 A11 11 0 0 0 0 8" fill="none"/>';
    case 'fenetre': return '<path d="M-13 3 H13 M-13 -3 H13 M-13 -5 V5 M13 -5 V5 M0 -3 V3"/>';
    case 'pfenetre': return '<path d="M-13 8 H13 M-11 8 V-1 M11 8 V-1 M-11 -1 A11 11 0 0 1 0 8 M11 -1 A11 11 0 0 0 0 8"/>';
    case 'baie': return '<path d="M-13 -2 H2 M-2 2 H13 M-13 -5 V5 M13 -5 V5"/>';
    case 'garage': return '<path d="M-13 0 H13" stroke-dasharray="3 2"/><path d="M-13 -5 V5 M13 -5 V5"/>';
    default: return '';
  }
}

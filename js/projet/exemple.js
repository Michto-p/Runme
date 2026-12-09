// Plan d'exemple : un T3 d'environ 80 m² entièrement équipé.
import { uid } from '../utils.js';

export function exempleT3() {
  const rooms = [];
  const items = [];
  const R = (nom, type, x, y, w, h) => { const r = { id: uid(), nom, type, x, y, w, h }; rooms.push(r); return r; };
  const I = (type, x, y, extra = {}) => items.push({ id: uid(), type, x, y, ...extra });

  R('Séjour', 'sejour', 0, 0, 6, 4.5);
  R('Cuisine', 'cuisine', 6, 0, 4, 3);
  R('Entrée', 'entree', 6, 3, 4, 1.5);
  R('Chambre 1', 'chambre', 0, 4.5, 3.5, 3.5);
  R('Chambre 2', 'chambre', 3.5, 4.5, 3, 3.5);
  R('Salle de bain', 'sdb', 6.5, 4.5, 2, 3.5);
  R('WC', 'wc', 8.5, 4.5, 1.5, 1.5);
  R('Cellier', 'cellier', 8.5, 6, 1.5, 2);

  // Séjour
  I('pl', 1.5, 2.2); I('pl', 4.5, 2.2);
  I('vv', 5.8, 3.6); I('vv', 0.3, 0.3);
  I('pc', 0.15, 1.5); I('pc', 0.15, 3.5); I('pc2', 2, 0.15); I('pc', 4, 0.15); I('pc', 5.85, 1.2); I('pc', 3, 4.35);
  I('rj45', 2.6, 0.15); I('tv', 3.3, 0.15);
  I('rad', 1, 4.35, { puissance: 1500 }); I('rad', 4.8, 4.35, { puissance: 1500 });
  I('vr', 2, 0.35); I('vr', 4.6, 0.35);
  I('daaf', 3, 2.2);
  // Cuisine
  I('pl', 8, 1.5); I('int', 6.2, 2.8);
  I('pc', 7, 0.15); I('pc', 7.6, 0.15); I('pc', 8.4, 0.15); I('pc', 9, 0.15); I('pc', 9.85, 1.5); I('pc', 9.85, 2.4);
  I('plaque', 8, 0.4); I('four', 8.8, 0.4); I('lv', 7.2, 0.4); I('cong', 9.6, 2.85);
  I('rad', 6.2, 1.5, { puissance: 1000 });
  // Entrée
  I('pl', 7.5, 3.75); I('bp', 6.2, 4.3); I('bp', 9.8, 3.2); I('pl', 9, 3.75);
  I('pc', 8, 4.35); I('tableau', 9.6, 4.2); I('daaf', 8.3, 3.75);
  // Chambre 1
  I('pl', 1.75, 6.25); I('int', 3.3, 4.7);
  I('pc', 0.15, 5.5); I('pc', 0.15, 7); I('pc', 1.75, 7.85); I('rj45', 2.5, 7.85);
  I('rad', 1.75, 4.65, { puissance: 1000 }); I('vr', 1, 7.65);
  // Chambre 2
  I('pl', 5, 6.25); I('int', 6.3, 4.7);
  I('pc', 3.65, 5.5); I('pc', 3.65, 7); I('pc', 5, 7.85); I('rj45', 5.8, 7.85);
  I('rad', 5, 4.65, { puissance: 1000 }); I('vr', 4.3, 7.65);
  // Salle de bain
  I('pl', 7.5, 6.25); I('applique', 7.5, 7.85); I('int', 6.7, 4.7);
  I('pc', 8.35, 7); I('rad', 6.65, 6.5, { puissance: 750 }); I('vmc', 8.2, 5);
  // WC
  I('pl', 9.25, 5.25); I('int', 8.7, 5.9);
  // Cellier
  I('pl', 9.25, 7); I('int', 8.7, 6.2);
  I('ll', 9.85, 7.6); I('sl', 9.85, 6.8); I('ce', 9.2, 7.85);

  return { rooms, items };
}

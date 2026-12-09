// Plan d'exemple : un T3 d'environ 80 m² avec murs, ouvertures et installation complète.
import { uid } from '../utils.js';
import { rectPts, wallsFromRooms, nearestWall } from './geom.js';
import { autoLink } from './model.js';

export function exempleT3() {
  const rooms = [];
  const items = [];
  const R = (nom, type, x, y, w, h) => rooms.push({ id: uid(), nom, type, pts: rectPts(x, y, w, h) });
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
  I('vv', 5.75, 3.7); I('vv', 0.3, 0.3);
  I('pc', 0.2, 1.5); I('pc', 0.2, 3.5); I('pc2', 1.2, 0.2); I('pc', 3.9, 0.2); I('pc', 5.8, 1.2); I('pc', 3, 4.3);
  I('rj45', 2.6, 4.3); I('tv', 3.4, 4.3);
  I('rad', 1, 4.3, { puissance: 1500 }); I('rad', 4.8, 4.3, { puissance: 1500 });
  I('vr', 2.2, 0.35); I('vr', 4.6, 0.35); I('cmdvr', 5.75, 3.2);
  I('daaf', 3, 2.2);
  // Cuisine
  I('pl', 8, 1.5); I('int', 6.6, 2.8);
  I('pc', 6.4, 0.2); I('pc', 7, 0.2); I('pc', 9.2, 0.2); I('pc', 9.8, 0.4); I('pc', 9.8, 1.5); I('pc', 9.8, 2.4);
  I('plaque', 7.8, 0.4); I('hotte', 7.8, 0.75); I('four', 8.5, 0.4); I('lv', 7.2, 0.6); I('cong', 9.5, 2.75);
  I('rad', 6.2, 1.5, { puissance: 1000 });
  // Entrée
  I('pl', 7.5, 3.75); I('pl', 9, 3.75); I('bp', 6.25, 4.25); I('bp', 9.75, 3.25); I('bp', 8.2, 3.2);
  I('pc', 8, 4.3); I('tableau', 9.6, 4.15); I('daaf', 8.3, 3.75); I('visio', 9.8, 4.0); I('coffcom', 6.6, 3.2);
  // Chambre 1
  I('pl', 1.75, 6.25); I('int', 2.6, 4.75);
  I('pc', 0.2, 5.5); I('pc', 0.2, 7); I('pc', 1.75, 7.8); I('rj45', 2.5, 7.8);
  I('rad', 1.75, 4.7, { puissance: 1000 }); I('vr', 1, 7.65); I('cmdvr', 3.3, 5.2);
  // Chambre 2
  I('pl', 5, 6.25); I('int', 5.7, 4.75);
  I('pc', 3.7, 5.5); I('pc', 3.7, 7); I('pc', 5, 7.8); I('rj45', 5.8, 7.8);
  I('rad', 4.4, 4.7, { puissance: 1000 }); I('vr', 4.3, 7.65); I('cmdvr', 6.3, 5.5);
  // Salle de bain
  I('pl', 7.5, 6.25); I('applique', 7.5, 7.8); I('int', 7.4, 4.75); I('int', 6.7, 7.5);
  I('pc', 8.3, 7); I('ssv', 6.7, 6.3, { puissance: 750 }); I('vmc', 8.2, 5);
  // WC
  I('pl', 9.25, 5.25); I('int', 9.75, 4.75);
  // Cellier
  I('pl', 9.25, 7); I('int', 8.75, 6.25);
  I('ll', 9.8, 7.6); I('sl', 9.8, 6.8); I('ce', 9.2, 7.8);

  const walls = wallsFromRooms(rooms, { makeId: uid });
  const openings = [];
  const O = (type, x, y, largeur, extra = {}) => {
    const n = nearestWall(walls, { x, y }, 0.05);
    if (n) openings.push({ id: uid(), type, wallId: n.wall.id, t: n.t, largeur, ...extra });
  };
  // Extérieur
  O('porte', 10, 3.75, 0.9, { flip: true });
  O('baie', 3.5, 0, 2.4);
  O('fenetre', 0, 2.2, 1.2);
  O('fenetre', 8.2, 0, 1.0);
  O('fenetre', 1.5, 8, 1.2);
  O('fenetre', 5, 8, 1.2);
  O('fenetre', 7.5, 8, 0.6);
  // Intérieur
  O('porte2', 6, 3.75, 1.2, { side: true });
  O('porte', 6.7, 3, 0.8, { side: true });
  O('porte', 3, 4.5, 0.8);
  O('porte', 6.1, 4.5, 0.73);
  O('porte', 7.1, 4.5, 0.73);
  O('porte', 9.25, 4.5, 0.73);
  O('porte', 9.25, 6, 0.73, { side: true });

  const p = { rooms, items, walls, openings, circuits: [], diffs: null, extras: [{ id: uid(), kind: 'parafoudre', label: 'Parafoudre', modules: 2 }], hidden: [] };
  autoLink(p);
  return p;
}

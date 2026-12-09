// Géométrie du plan (mètres) : polygones, segments, murs.

export const polyArea = (pts) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
};

export const polyPerimeter = (pts) => pts.reduce((s, a, i) => s + Math.hypot(pts[(i + 1) % pts.length].x - a.x, pts[(i + 1) % pts.length].y - a.y), 0);

export function pointInPoly(pt, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Projection d'un point sur un segment : t (0..1), distance et point projeté. */
export function projectOnSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2));
  const q = { x: a.x + t * dx, y: a.y + t * dy };
  return { t, q, d: Math.hypot(p.x - q.x, p.y - q.y) };
}

export function distToPoly(pt, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length; i++) d = Math.min(d, projectOnSegment(pt, pts[i], pts[(i + 1) % pts.length]).d);
  return d;
}

export const bbox = (pts) => {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

/** Point où écrire le nom de la pièce : centre de la boîte si à l'intérieur, sinon un point intérieur. */
export function labelPoint(pts) {
  const b = bbox(pts);
  const c = { x: (b.x0 + b.x1) / 2, y: b.y0 + (b.y1 - b.y0) * 0.3 };
  if (pointInPoly(c, pts)) return c;
  // Balaye une grille et prend le point intérieur le plus éloigné des bords.
  let best = c, bd = -1;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
    const p = { x: b.x0 + ((b.x1 - b.x0) * i) / 12, y: b.y0 + ((b.y1 - b.y0) * j) / 12 };
    if (!pointInPoly(p, pts)) continue;
    const d = distToPoly(p, pts);
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

export const wallLength = (w) => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);

export const rectPts = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Murs à partir des pièces : les bords communs à deux pièces deviennent des cloisons (10 cm),
 * les autres des murs extérieurs (20 cm). Les bords alignés sont fusionnés.
 */
export function wallsFromRooms(rooms, { ext = 0.2, int = 0.1, makeId = () => Math.random().toString(36).slice(2) } = {}) {
  const lines = new Map(); // clé de la droite -> { horizontal, c, intervals: [[a,b,roomId]] }
  const diag = [];
  for (const r of rooms) {
    for (let i = 0; i < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[(i + 1) % r.pts.length];
      if (Math.abs(a.y - b.y) < 1e-6) {
        const k = 'h' + r3(a.y);
        if (!lines.has(k)) lines.set(k, { h: true, c: a.y, iv: [] });
        lines.get(k).iv.push([Math.min(a.x, b.x), Math.max(a.x, b.x), r.id]);
      } else if (Math.abs(a.x - b.x) < 1e-6) {
        const k = 'v' + r3(a.x);
        if (!lines.has(k)) lines.set(k, { h: false, c: a.x, iv: [] });
        lines.get(k).iv.push([Math.min(a.y, b.y), Math.max(a.y, b.y), r.id]);
      } else diag.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
  }
  const walls = [];
  for (const { h, c, iv } of lines.values()) {
    const cuts = [...new Set(iv.flatMap(([a, b]) => [r3(a), r3(b)]))].sort((x, y) => x - y);
    let cur = null;
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2;
      const n = new Set(iv.filter(([s, e]) => s <= m && e >= m).map((x) => x[2])).size;
      if (!n) { if (cur) walls.push(cur); cur = null; continue; }
      const ep = n > 1 ? int : ext;
      if (cur && cur.ep === ep) { cur.b = b; continue; }
      if (cur) walls.push(cur);
      cur = { a, b, ep, h, c };
    }
    if (cur) walls.push(cur);
  }
  return [
    ...walls.map(({ a, b, ep, h, c }) => ({ id: makeId(), ep, ...(h ? { x1: a, y1: c, x2: b, y2: c } : { x1: c, y1: a, x2: c, y2: b }) })),
    ...diag.map((d) => ({ id: makeId(), ep: ext, ...d })),
  ];
}

/** Mur le plus proche d'un point (dans la limite `max` en mètres). */
export function nearestWall(walls, pt, max = 0.4) {
  let best = null;
  for (const w of walls) {
    const pr = projectOnSegment(pt, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
    if (pr.d <= max && (!best || pr.d < best.d)) best = { wall: w, ...pr };
  }
  return best;
}

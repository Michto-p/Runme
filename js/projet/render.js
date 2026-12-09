// Dessins SVG : plan d'architecte + installation, tableau électrique, schéma unifilaire.
import { TYPES, glyph, CIRCUIT_COLORS, CAT_LAYER, isCommand } from './symbols.js';
import { roomArea, MODULES_PAR_RANGEE } from './model.js';
import { labelPoint, bbox, wallLength } from './geom.js';
import { esc, fmtNum } from '../utils.js';

export const S = 50; // pixels par mètre

export const circuitColors = (circuits) => {
  const m = new Map();
  circuits.forEach((c, i) => c.items.forEach((id) => m.set(id, CIRCUIT_COLORS[i % CIRCUIT_COLORS.length])));
  return m;
};
export const colorOf = (circuits, c) => CIRCUIT_COLORS[Math.max(0, circuits.indexOf(c)) % CIRCUIT_COLORS.length];
export const itemLayer = (type) => CAT_LAYER[TYPES[type]?.cat] || 'securite';

const ROOM_FILL = { sejour: '#fef9c3', chambre: '#e0f2fe', cuisine: '#fee2e2', sdb: '#ccfbf1', wc: '#ccfbf1', entree: '#f3f4f6', bureau: '#ede9fe', cellier: '#f5f5f4', garage: '#e7e5e4', exterieur: '#dcfce7', autre: '#f9fafb' };
const P = (pt) => `${(pt.x * S).toFixed(1)},${(pt.y * S).toFixed(1)}`;
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k });

export function wallFrame(w) {
  const L = wallLength(w) || 1e-6;
  const u = { x: (w.x2 - w.x1) / L, y: (w.y2 - w.y1) / L };
  return { L, u, n: { x: -u.y, y: u.x }, a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } };
}

/** Ouvertures d'un mur, bornées pour rester dans le mur. */
export function wallOpenings(p, w) {
  const { L } = wallFrame(w);
  return p.openings.filter((o) => o.wallId === w.id).map((o) => {
    const half = Math.min(o.largeur, L) / 2;
    const c = Math.min(Math.max(o.t * L, half), L - half);
    return { o, s: c - half, e: c + half, c };
  }).sort((x, y) => x.s - y.s);
}

function wallSVG(p, w, sel) {
  const { L, u, n, a } = wallFrame(w);
  const ops = wallOpenings(p, w);
  const pieces = [];
  let cur = 0;
  for (const { s, e } of ops) { if (s > cur + 1e-3) pieces.push([cur, s]); cur = Math.max(cur, e); }
  if (cur < L - 1e-3) pieces.push([cur, L]);
  const h = w.ep / 2;
  let out = `<g data-wall="${w.id}" class="wall">`;
  for (const [s, e] of pieces) {
    const s2 = s <= 1e-3 ? s - h : s, e2 = e >= L - 1e-3 ? e + h : e;
    const p1 = add(a, u, s2), p2 = add(a, u, e2);
    out += `<polygon points="${P(add(p1, n, h))} ${P(add(p2, n, h))} ${P(add(p2, n, -h))} ${P(add(p1, n, -h))}" fill="${w.ep >= 0.15 ? '#1f2937' : '#4b5563'}"/>`;
  }
  // Zone de sélection invisible sur toute la longueur.
  out += `<line x1="${w.x1 * S}" y1="${w.y1 * S}" x2="${w.x2 * S}" y2="${w.y2 * S}" stroke="transparent" stroke-width="${Math.max(w.ep * S, 14)}"/>`;
  if (sel) {
    out += `<line x1="${w.x1 * S}" y1="${w.y1 * S}" x2="${w.x2 * S}" y2="${w.y2 * S}" stroke="#f59e0b" stroke-width="3" stroke-dasharray="8 5"/>
      <circle data-wend="${w.id}:1" cx="${w.x1 * S}" cy="${w.y1 * S}" r="9" fill="#f59e0b" stroke="#fff" stroke-width="2"/>
      <circle data-wend="${w.id}:2" cx="${w.x2 * S}" cy="${w.y2 * S}" r="9" fill="#f59e0b" stroke="#fff" stroke-width="2"/>`;
  }
  return out + '</g>';
}

function arcPath(H, from, to, r) {
  const v1 = { x: from.x - H.x, y: from.y - H.y }, v2 = { x: to.x - H.x, y: to.y - H.y };
  const sweep = v1.x * v2.y - v1.y * v2.x > 0 ? 1 : 0;
  return `M${P(from)} A${(r * S).toFixed(1)} ${(r * S).toFixed(1)} 0 0 ${sweep} ${P(to)}`;
}

function openingSVG(p, w, op, sel) {
  const { o, s, e } = op;
  const { u, n, a } = wallFrame(w);
  const h = w.ep / 2, wd = e - s;
  const A = add(a, u, s), B = add(a, u, e);
  const side = o.side ? -1 : 1;
  let g = '';
  const jambs = `<path d="M${P(add(A, n, h))} L${P(add(A, n, -h))} M${P(add(B, n, h))} L${P(add(B, n, -h))}" stroke="#1f2937" stroke-width="2"/>`;
  const leaf = (H, J, len) => {
    const end = add(H, n, side * len);
    return `<path d="M${P(H)} L${P(end)}" stroke="#1f2937" stroke-width="2.5"/><path d="${arcPath(H, end, J, len)}" fill="none" stroke="#6b7280" stroke-width="1.2" stroke-dasharray="4 3"/>`;
  };
  const glass = `<path d="M${P(add(A, n, h * 0.35))} L${P(add(B, n, h * 0.35))} M${P(add(A, n, -h * 0.35))} L${P(add(B, n, -h * 0.35))}" stroke="#0ea5e9" stroke-width="1.6"/>`;
  switch (o.type) {
    case 'porte': g = o.flip ? leaf(B, A, wd) : leaf(A, B, wd); break;
    case 'porte2': { const M = add(a, u, (s + e) / 2); g = leaf(A, M, wd / 2) + leaf(B, M, wd / 2); break; }
    case 'fenetre': g = `<polygon points="${P(add(A, n, h))} ${P(add(B, n, h))} ${P(add(B, n, -h))} ${P(add(A, n, -h))}" fill="#fff" stroke="#1f2937" stroke-width="1.2"/>${glass}`; break;
    case 'pfenetre': { const M = add(a, u, (s + e) / 2); g = `<polygon points="${P(add(A, n, h))} ${P(add(B, n, h))} ${P(add(B, n, -h))} ${P(add(A, n, -h))}" fill="#fff" stroke="#1f2937" stroke-width="1.2"/>${glass}` + leaf(A, M, wd / 2) + leaf(B, M, wd / 2); break; }
    case 'baie': {
      const M1 = add(a, u, s + wd * 0.55), M2 = add(a, u, s + wd * 0.45);
      g = `<polygon points="${P(add(A, n, h))} ${P(add(B, n, h))} ${P(add(B, n, -h))} ${P(add(A, n, -h))}" fill="#fff" stroke="#1f2937" stroke-width="1.2"/>
        <path d="M${P(add(A, n, h * 0.3))} L${P(add(M1, n, h * 0.3))} M${P(add(M2, n, -h * 0.3))} L${P(add(B, n, -h * 0.3))}" stroke="#0ea5e9" stroke-width="2.5"/>`;
      break;
    }
    case 'garage': g = `<path d="M${P(A)} L${P(B)}" stroke="#1f2937" stroke-width="2" stroke-dasharray="6 4"/>`; break;
    default: break;
  }
  const hit = `<polygon points="${P(add(A, n, Math.max(h, 0.15)))} ${P(add(B, n, Math.max(h, 0.15)))} ${P(add(B, n, -Math.max(h, 0.15)))} ${P(add(A, n, -Math.max(h, 0.15)))}" fill="${sel ? 'rgba(245,158,11,.3)' : 'transparent'}" stroke="${sel ? '#f59e0b' : 'none'}" stroke-width="2"/>`;
  return `<g data-opening="${o.id}" class="opening">${jambs}${g}${hit}</g>`;
}

function cotesSVG(w) {
  const { L, u, n } = wallFrame(w);
  if (L < 0.4) return '';
  const off = w.ep / 2 + 0.22;
  const m = { x: (w.x1 + w.x2) / 2 + n.x * off, y: (w.y1 + w.y2) / 2 + n.y * off };
  let ang = (Math.atan2(u.y, u.x) * 180) / Math.PI;
  if (ang > 90 || ang <= -90) ang += 180;
  return `<text transform="translate(${P(m)}) rotate(${ang.toFixed(1)})" text-anchor="middle" dy="4" font-size="10" fill="#475569" stroke="#fff" stroke-width="3" paint-order="stroke">${fmtNum(L, 2)}</text>`;
}

/** Contenu SVG du plan (coordonnées en pixels). */
export function planContent(p, o = {}) {
  const { colors = new Map(), selected = null, preview = null, grid = true, bounds = planBounds(p), wallPreview = null, polyPreview = null, linkSource = null } = o;
  const hidden = new Set(o.hidden ?? p.hidden ?? []);
  const isSel = (kind, id) => selected?.kind === kind && selected.id === id;
  let out = '';
  if (grid) {
    out += '<g class="grid" stroke-width="1">';
    for (let x = Math.floor(bounds.x0); x <= bounds.x1; x++) out += `<line x1="${x * S}" y1="${bounds.y0 * S}" x2="${x * S}" y2="${bounds.y1 * S}" stroke="${x % 5 ? '#eef0f3' : '#dfe3e8'}"/>`;
    for (let y = Math.floor(bounds.y0); y <= bounds.y1; y++) out += `<line x1="${bounds.x0 * S}" y1="${y * S}" x2="${bounds.x1 * S}" y2="${y * S}" stroke="${y % 5 ? '#eef0f3' : '#dfe3e8'}"/>`;
    out += '</g>';
  }
  if (!hidden.has('pieces')) {
    for (const r of p.rooms) {
      const sel = isSel('room', r.id);
      const lp = labelPoint(r.pts);
      const b = bbox(r.pts);
      out += `<g data-room="${r.id}" class="room${sel ? ' sel' : ''}">
        <polygon points="${r.pts.map(P).join(' ')}" fill="${ROOM_FILL[r.type] || '#f9fafb'}" stroke="${p.walls.length ? 'none' : '#111827'}" stroke-width="4"/>
        <text x="${lp.x * S}" y="${lp.y * S - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#374151">${esc(r.nom)}</text>
        <text x="${lp.x * S}" y="${lp.y * S + 12}" text-anchor="middle" font-size="10.5" fill="#6b7280">${fmtNum(roomArea(r), 1)} m²${r.pts.length === 4 ? ` · ${fmtNum(b.x1 - b.x0, 2)} × ${fmtNum(b.y1 - b.y0, 2)}` : ''}</text>
        ${sel ? `<polygon points="${r.pts.map(P).join(' ')}" fill="none" stroke="#f59e0b" stroke-width="3" stroke-dasharray="8 5"/>
          ${r.pts.map((pt, i) => `<rect data-vertex="${r.id}:${i}" x="${pt.x * S - 9}" y="${pt.y * S - 9}" width="18" height="18" rx="4" fill="#f59e0b" stroke="#fff" stroke-width="2"/>`).join('')}` : ''}
      </g>`;
    }
  }
  if (!hidden.has('archi')) {
    for (const w of p.walls) out += wallSVG(p, w, isSel('wall', w.id));
    for (const w of p.walls) for (const op of wallOpenings(p, w)) out += openingSVG(p, w, op, isSel('opening', op.o.id));
  }
  if (!hidden.has('cotes')) out += p.walls.map(cotesSVG).join('');
  if (preview) {
    out += `<rect x="${preview.x * S}" y="${preview.y * S}" width="${preview.w * S}" height="${preview.h * S}" fill="rgba(245,158,11,.15)" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 4"/>
      <text x="${(preview.x + preview.w / 2) * S}" y="${(preview.y + preview.h / 2) * S}" text-anchor="middle" font-size="13" font-weight="700" fill="#92400e">${fmtNum(preview.w, 2)} × ${fmtNum(preview.h, 2)} m</text>`;
  }
  if (wallPreview) {
    const { a, b, ep } = wallPreview;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    out += `<line x1="${a.x * S}" y1="${a.y * S}" x2="${b.x * S}" y2="${b.y * S}" stroke="rgba(31,41,55,.55)" stroke-width="${ep * S}" stroke-linecap="square"/>
      <circle cx="${a.x * S}" cy="${a.y * S}" r="5" fill="#f59e0b"/>
      <text x="${((a.x + b.x) / 2) * S}" y="${((a.y + b.y) / 2) * S - 12}" text-anchor="middle" font-size="13" font-weight="800" fill="#92400e" stroke="#fff" stroke-width="3" paint-order="stroke">${fmtNum(L, 2)} m</text>`;
  }
  if (polyPreview?.length) {
    out += `<polyline points="${polyPreview.map(P).join(' ')}" fill="rgba(245,158,11,.12)" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 4"/>
      ${polyPreview.slice(0, -1).map((pt, i) => `<circle cx="${pt.x * S}" cy="${pt.y * S}" r="${i ? 4 : 8}" fill="${i ? '#f59e0b' : '#fff'}" stroke="#f59e0b" stroke-width="2"/>`).join('')}`;
  }
  // Liaisons commande -> récepteur (pointillés)
  const byId = new Map(p.items.map((it) => [it.id, it]));
  const visible = (it) => !hidden.has(itemLayer(it.type));
  if (!hidden.has('liaisons')) {
    for (const cmd of p.items.filter((x) => isCommand(x.type) && x.cibles?.length && visible(x))) {
      for (const id of cmd.cibles) {
        const t = byId.get(id);
        if (!t || !visible(t)) continue;
        const c = colors.get(t.id) || '#374151';
        const mx = (cmd.x + t.x) / 2 + (t.y - cmd.y) * 0.12, my = (cmd.y + t.y) / 2 - (t.x - cmd.x) * 0.12;
        out += `<path class="link" d="M${P(cmd)} Q${(mx * S).toFixed(1)},${(my * S).toFixed(1)} ${P(t)}" fill="none" stroke="${c}" stroke-width="1.6" stroke-dasharray="5 4" opacity=".85"/>`;
      }
    }
  }
  for (const it of p.items) {
    if (!visible(it)) continue;
    const sel = isSel('item', it.id), src = linkSource === it.id;
    const color = it.type === 'tableau' ? '#111827' : colors.get(it.id) || '#374151';
    out += `<g data-item="${it.id}" class="sym" transform="translate(${P(it)})" style="color:${color}" stroke="${color}" stroke-width="1.8" fill="none">
      ${sel || src ? `<circle r="17" fill="${src ? 'rgba(37,99,235,.2)' : 'rgba(245,158,11,.25)'}" stroke="${src ? '#2563eb' : '#f59e0b'}" stroke-width="2"/>` : '<circle r="15" fill="transparent" stroke="none"/>'}
      <g transform="rotate(${it.rot || 0})">${glyph(it.type)}</g>
      ${it.label ? `<text y="24" text-anchor="middle" font-size="9" fill="#111827" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(it.label)}</text>` : ''}</g>`;
  }
  return out;
}

export function planBounds(p, margin = 1) {
  const xs = [...p.rooms.flatMap((r) => r.pts.map((q) => q.x)), ...p.walls.flatMap((w) => [w.x1, w.x2]), ...p.items.map((i) => i.x)];
  const ys = [...p.rooms.flatMap((r) => r.pts.map((q) => q.y)), ...p.walls.flatMap((w) => [w.y1, w.y2]), ...p.items.map((i) => i.y)];
  if (!xs.length) return { x0: -1, y0: -1, x1: 12, y1: 9 };
  return { x0: Math.floor(Math.min(...xs)) - margin, y0: Math.floor(Math.min(...ys)) - margin, x1: Math.ceil(Math.max(...xs)) + margin, y1: Math.ceil(Math.max(...ys)) + margin };
}

/** Plan autonome (impression). */
export function planSVG(p, circuits, opts = {}) {
  const b = planBounds(p);
  return `<svg class="plan-static" viewBox="${b.x0 * S} ${b.y0 * S} ${(b.x1 - b.x0) * S} ${(b.y1 - b.y0) * S}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif">
    ${planContent(p, { colors: circuitColors(circuits), grid: opts.grid ?? false, bounds: b })}</svg>`;
}

const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
export const etiquette = (c) => c.etiquette || c.nom;

/** Vue de face du tableau : rangées de 13 modules avec étiquettes. */
export function tableauSVG(tab, circuits) {
  const MW = 38, MH = 96, PAD = 24, ROWH = MH + 120;
  const W = PAD * 2 + MODULES_PAR_RANGEE * MW;
  const H = PAD * 2 + tab.rows.length * ROWH;
  let out = `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="14" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>`;
  tab.rows.forEach((row, ri) => {
    const y = PAD + ri * ROWH;
    out += `<rect x="${PAD - 6}" y="${y + MH / 2 - 8}" width="${MODULES_PAR_RANGEE * MW + 12}" height="16" fill="#cbd5e1"/>`;
    let x = PAD;
    for (const m of row) {
      const w = m.modules * MW;
      if (m.kind === 'id') {
        const d = m.ref;
        out += `<rect x="${x + 1}" y="${y}" width="${w - 2}" height="${MH}" rx="4" fill="${d.type !== 'AC' ? '#e0e7ff' : '#fff'}" stroke="#334155" stroke-width="1.5"/>
          <rect x="${x + w / 2 - 10}" y="${y + 52}" width="20" height="26" rx="3" fill="#334155"/>
          <text x="${x + w / 2}" y="${y + 18}" text-anchor="middle" font-size="12" font-weight="800">${esc(short(d.nom, 8))}</text>
          <text x="${x + w / 2}" y="${y + 32}" text-anchor="middle" font-size="10">${d.calibre} A 30 mA</text>
          <text x="${x + w / 2}" y="${y + 45}" text-anchor="middle" font-size="10" font-weight="700" fill="${d.type !== 'AC' ? '#3730a3' : '#334155'}">type ${d.type}</text>`;
      } else {
        let label, text, color = '#94a3b8', dark = '#64748b';
        if (m.kind === 'extra') { label = short(m.ref.label, 6); text = m.ref.label; }
        else {
          const c = m.kind === 'disj' ? m.ref : circuits.find((x) => x.id === m.ref.circuitId);
          color = colorOf(circuits, c);
          label = m.kind === 'disj' ? `${c.calibre} A` : m.kind === 'hc' ? 'HC' : 'TL';
          text = m.kind === 'disj' ? etiquette(c) : `${m.kind === 'hc' ? 'Contacteur' : 'Télérupteur'} ${etiquette(c)}`;
          if (m.kind === 'disj') dark = '#111827';
        }
        out += `<rect x="${x + 1}" y="${y}" width="${w - 2}" height="${MH}" rx="4" fill="#fff" stroke="#334155" stroke-width="1.5"/>
          <rect x="${x + 1}" y="${y}" width="${w - 2}" height="8" rx="3" fill="${color}"/>
          <rect x="${x + w / 2 - 6}" y="${y + 52}" width="12" height="24" rx="2" fill="${dark}"/>
          <text x="${x + w / 2}" y="${y + 30}" text-anchor="middle" font-size="${label.length > 4 ? 9 : 11}" font-weight="800">${esc(label)}</text>
          <text transform="translate(${x + w / 2 + 4},${y + MH + 8}) rotate(90)" font-size="10.5" fill="#111827">${esc(short(text, 20))}</text>`;
      }
      x += w;
    }
    for (let i = (x - PAD) / MW; i < MODULES_PAR_RANGEE; i++) {
      out += `<rect x="${PAD + i * MW + 3}" y="${y + 6}" width="${MW - 6}" height="${MH - 12}" rx="4" fill="none" stroke="#cbd5e1" stroke-dasharray="4 3"/>`;
    }
    out += `<text x="${W - PAD}" y="${y - 4}" text-anchor="end" font-size="10" fill="#64748b">Rangée ${ri + 1}</text>`;
  });
  return `<svg class="tableau-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif" fill="#111827">${out}</svg>`;
}

/** Bandeaux d'étiquettes à imprimer et coller sur le tableau (1 case = 1 module de 18 mm). */
export function etiquettesHTML(tab, circuits) {
  return `<div class="etiq-sheet">${tab.rows.filter((r) => r.length).map((row, i) => `<div class="etiq-row"><span class="etiq-n">R${i + 1}</span>${row.map((m) => {
    let t;
    if (m.kind === 'id') t = `${m.ref.nom} ${m.ref.calibre} A ${m.ref.type}`;
    else if (m.kind === 'extra') t = m.ref.label;
    else if (m.kind === 'disj') t = `${etiquette(m.ref)} ${m.ref.calibre} A`;
    else t = `${m.kind === 'hc' ? 'HC' : 'TL'} ${etiquette(circuits.find((c) => c.id === m.ref.circuitId))}`;
    return `<span class="etiq" style="width:${m.modules * 18}mm">${esc(t)}</span>`;
  }).join('')}</div>`).join('')}</div>`;
}

/** Schéma unifilaire : branchement → différentiels → circuits. */
export function unifilaireSVG(tab, circuits, longueurs = new Map()) {
  const RH = 30, GAP = 26, X_BUS = 180, X_ID = 210, X_SUB = 330, X_DJ = 370, X_TXT = 420;
  let y = 30, out = '';
  const idYs = [];
  for (const d of tab.ids) {
    const extras = tab.rows.flat().filter((m) => m.kind === 'extra' && m.ref.diffId === d.id);
    const lines = [...d.circuits.map((c) => ({ c })), ...extras.map((m) => ({ e: m.ref }))];
    const n = Math.max(lines.length, 1);
    const top = y, mid = y + ((n - 1) * RH) / 2;
    idYs.push(mid);
    out += `<line x1="${X_BUS}" y1="${mid}" x2="${X_ID}" y2="${mid}"/>
      <rect x="${X_ID}" y="${mid - 22}" width="96" height="44" rx="4" fill="${d.type !== 'AC' ? '#e0e7ff' : '#fff'}"/>
      <text x="${X_ID + 48}" y="${mid - 6}" text-anchor="middle" font-size="12" font-weight="800" stroke="none" fill="#111827">${esc(short(d.nom, 9))} · ${d.type}</text>
      <text x="${X_ID + 48}" y="${mid + 11}" text-anchor="middle" font-size="11" stroke="none" fill="#111827">${d.calibre} A · 30 mA</text>
      <line x1="${X_ID + 96}" y1="${mid}" x2="${X_SUB}" y2="${mid}"/>
      ${n > 1 ? `<line x1="${X_SUB}" y1="${top}" x2="${X_SUB}" y2="${top + (n - 1) * RH}"/>` : ''}`;
    lines.forEach(({ c, e }, i) => {
      const cy = top + i * RH;
      if (e) {
        out += `<line x1="${X_SUB}" y1="${cy}" x2="${X_DJ}" y2="${cy}"/><rect x="${X_DJ}" y="${cy - 8}" width="22" height="16" fill="#f1f5f9"/>
          <text x="${X_TXT}" y="${cy + 4}" font-size="12" stroke="none" fill="#475569">${esc(e.label)}</text>`;
        return;
      }
      const color = colorOf(circuits, c);
      const aux = tab.aux.filter((a) => a.circuitId === c.id).map((a) => (a.kind === 'hc' ? ' + contacteur HC' : ' + télérupteur')).join('');
      const L = longueurs.get(c.id);
      out += `<line x1="${X_SUB}" y1="${cy}" x2="${X_DJ}" y2="${cy}"/>
        <rect x="${X_DJ}" y="${cy - 8}" width="22" height="16" fill="#fff"/><line x1="${X_DJ + 3}" y1="${cy + 6}" x2="${X_DJ + 19}" y2="${cy - 6}"/>
        <line x1="${X_DJ + 22}" y1="${cy}" x2="${X_TXT - 6}" y2="${cy}" stroke="${color}" stroke-width="3"/>
        <text x="${X_TXT}" y="${cy + 4}" font-size="12" stroke="none" fill="#111827"><tspan font-weight="800">${c.calibre} A</tspan> · ${fmtNum(c.section)} mm² · ${esc(etiquette(c))}${aux}${L ? ` · ${L} m` : ''}${c.items.length ? '' : ' · (réserve)'}</text>`;
    });
    y += n * RH + GAP;
  }
  const general = tab.rows.flat().filter((m) => m.kind === 'extra' && !tab.ids.some((d) => d.id === m.ref.diffId));
  const H = Math.max(y, 140) + general.length * 22;
  const first = idYs[0] ?? 60, last = idYs[idYs.length - 1] ?? 60, mid = (first + last) / 2;
  out = `<rect x="16" y="${mid - 34}" width="128" height="68" rx="6" fill="#fef3c7"/>
    <text x="80" y="${mid - 12}" text-anchor="middle" font-size="11" font-weight="800" stroke="none" fill="#111827">Disjoncteur de</text>
    <text x="80" y="${mid + 3}" text-anchor="middle" font-size="11" font-weight="800" stroke="none" fill="#111827">branchement</text>
    <text x="80" y="${mid + 20}" text-anchor="middle" font-size="10.5" stroke="none" fill="#111827">500 mA (AGCP)</text>
    <line x1="144" y1="${mid}" x2="${X_BUS}" y2="${mid}"/>
    <line x1="${X_BUS}" y1="${first}" x2="${X_BUS}" y2="${last}" stroke-width="3"/>` + out
    + general.map((m, i) => `<text x="20" y="${y + 10 + i * 22}" font-size="12" stroke="none" fill="#475569">Tête de tableau : ${esc(m.ref.label)} (${m.modules} mod.)</text>`).join('');
  return `<svg class="unifilaire-svg" viewBox="0 0 980 ${H}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif" stroke="#111827" stroke-width="1.6" fill="none">${out}</svg>`;
}

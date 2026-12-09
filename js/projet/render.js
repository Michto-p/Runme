// Dessins SVG : plan de la maison, tableau électrique, schéma unifilaire.
import { TYPES, glyph, CIRCUIT_COLORS } from './symbols.js';
import { ROOM_TYPES, roomArea, MODULES_PAR_RANGEE } from './model.js';
import { esc, fmtNum } from '../utils.js';

export const S = 50; // pixels par mètre

export const circuitColors = (circuits) => {
  const m = new Map();
  circuits.forEach((c, i) => c.items.forEach((id) => m.set(id, CIRCUIT_COLORS[i % CIRCUIT_COLORS.length])));
  return m;
};
export const colorOf = (circuits, c) => CIRCUIT_COLORS[circuits.indexOf(c) % CIRCUIT_COLORS.length];

const ROOM_FILL = { sejour: '#fef9c3', chambre: '#e0f2fe', cuisine: '#fee2e2', sdb: '#ccfbf1', wc: '#ccfbf1', entree: '#f3f4f6', bureau: '#ede9fe', cellier: '#f5f5f4', garage: '#e7e5e4', exterieur: '#dcfce7', autre: '#f9fafb' };

/** Contenu SVG du plan (coordonnées en pixels, origine = 0,0 du plan). */
export function planContent(p, { colors = new Map(), selected = null, preview = null, grid = true, bounds } = {}) {
  const b = bounds || planBounds(p);
  let out = '';
  if (grid) {
    out += `<g class="grid" stroke="#e5e7eb" stroke-width="1">`;
    for (let x = Math.floor(b.x0); x <= b.x1; x++) out += `<line x1="${x * S}" y1="${b.y0 * S}" x2="${x * S}" y2="${b.y1 * S}"/>`;
    for (let y = Math.floor(b.y0); y <= b.y1; y++) out += `<line x1="${b.x0 * S}" y1="${y * S}" x2="${b.x1 * S}" y2="${y * S}"/>`;
    out += '</g>';
  }
  for (const r of p.rooms) {
    const sel = selected?.kind === 'room' && selected.id === r.id;
    out += `<g data-room="${r.id}" class="room${sel ? ' sel' : ''}">
      <rect x="${r.x * S}" y="${r.y * S}" width="${r.w * S}" height="${r.h * S}" fill="${ROOM_FILL[r.type] || '#f9fafb'}" stroke="#111827" stroke-width="5"/>
      <text x="${(r.x + r.w / 2) * S}" y="${(r.y + r.h * 0.3) * S - 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#374151">${esc(r.nom)}</text>
      <text x="${(r.x + r.w / 2) * S}" y="${(r.y + r.h * 0.3) * S + 12}" text-anchor="middle" font-size="10.5" fill="#6b7280">${fmtNum(r.w, 2)} × ${fmtNum(r.h, 2)} m · ${fmtNum(roomArea(r), 1)} m²</text>
      ${sel ? `<rect x="${r.x * S}" y="${r.y * S}" width="${r.w * S}" height="${r.h * S}" fill="none" stroke="#f59e0b" stroke-width="3" stroke-dasharray="8 5"/>
        <rect data-handle="${r.id}" x="${(r.x + r.w) * S - 10}" y="${(r.y + r.h) * S - 10}" width="20" height="20" rx="4" fill="#f59e0b" stroke="#fff" stroke-width="2"/>` : ''}
    </g>`;
  }
  if (preview) {
    out += `<rect x="${preview.x * S}" y="${preview.y * S}" width="${preview.w * S}" height="${preview.h * S}" fill="rgba(245,158,11,.15)" stroke="#f59e0b" stroke-width="3" stroke-dasharray="6 4"/>
      <text x="${(preview.x + preview.w / 2) * S}" y="${(preview.y + preview.h / 2) * S}" text-anchor="middle" font-size="13" font-weight="700" fill="#92400e">${fmtNum(preview.w, 2)} × ${fmtNum(preview.h, 2)} m</text>`;
  }
  for (const it of p.items) {
    const sel = selected?.kind === 'item' && selected.id === it.id;
    const color = it.type === 'tableau' ? '#111827' : colors.get(it.id) || '#374151';
    out += `<g data-item="${it.id}" class="sym" transform="translate(${it.x * S},${it.y * S})" style="color:${color}" stroke="${color}" stroke-width="1.8" fill="none">
      ${sel ? '<circle r="17" fill="rgba(245,158,11,.25)" stroke="#f59e0b" stroke-width="2"/>' : '<circle r="15" fill="transparent" stroke="none"/>'}
      ${glyph(it.type)}</g>`;
  }
  return out;
}

export function planBounds(p, margin = 1) {
  const xs = [...p.rooms.flatMap((r) => [r.x, r.x + r.w]), ...p.items.map((i) => i.x)];
  const ys = [...p.rooms.flatMap((r) => [r.y, r.y + r.h]), ...p.items.map((i) => i.y)];
  if (!xs.length) return { x0: -1, y0: -1, x1: 12, y1: 9 };
  return { x0: Math.floor(Math.min(...xs)) - margin, y0: Math.floor(Math.min(...ys)) - margin, x1: Math.ceil(Math.max(...xs)) + margin, y1: Math.ceil(Math.max(...ys)) + margin };
}

/** Plan autonome (impression, aperçu). */
export function planSVG(p, circuits, opts = {}) {
  const b = planBounds(p);
  const w = (b.x1 - b.x0) * S, h = (b.y1 - b.y0) * S;
  return `<svg class="plan-static" viewBox="${b.x0 * S} ${b.y0 * S} ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif">
    ${planContent(p, { colors: circuitColors(circuits), grid: opts.grid ?? true, bounds: b })}</svg>`;
}

const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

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
        out += `<rect x="${x + 1}" y="${y}" width="${w - 2}" height="${MH}" rx="4" fill="${d.type === 'A' ? '#e0e7ff' : '#fff'}" stroke="#334155" stroke-width="1.5"/>
          <rect x="${x + w / 2 - 10}" y="${y + 52}" width="20" height="26" rx="3" fill="#334155"/>
          <text x="${x + w / 2}" y="${y + 18}" text-anchor="middle" font-size="12" font-weight="800">${d.id}</text>
          <text x="${x + w / 2}" y="${y + 32}" text-anchor="middle" font-size="10">${d.calibre} A 30 mA</text>
          <text x="${x + w / 2}" y="${y + 45}" text-anchor="middle" font-size="10" font-weight="700" fill="${d.type === 'A' ? '#3730a3' : '#334155'}">type ${d.type}</text>`;
      } else {
        const c = m.kind === 'disj' ? m.ref : circuits.find((x) => x.id === m.ref.circuitId);
        const color = colorOf(circuits, c);
        const label = m.kind === 'disj' ? `${c.calibre} A` : m.kind === 'hc' ? 'HC' : 'TL';
        out += `<rect x="${x + 1}" y="${y}" width="${w - 2}" height="${MH}" rx="4" fill="#fff" stroke="#334155" stroke-width="1.5"/>
          <rect x="${x + 1}" y="${y}" width="${w - 2}" height="8" rx="3" fill="${color}"/>
          <rect x="${x + w / 2 - 6}" y="${y + 52}" width="12" height="24" rx="2" fill="${m.kind === 'disj' ? '#111827' : '#64748b'}"/>
          <text x="${x + w / 2}" y="${y + 30}" text-anchor="middle" font-size="11" font-weight="800">${label}</text>
          <text transform="translate(${x + w / 2 + 4},${y + MH + 8}) rotate(90)" font-size="10.5" fill="#111827">${esc(short(m.kind === 'disj' ? c.nom : `${label === 'HC' ? 'Contacteur' : 'Télérupteur'} ${c.nom}`, 20))}</text>`;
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

/** Schéma unifilaire : branchement → différentiels → circuits. */
export function unifilaireSVG(tab, circuits, longueurs = new Map()) {
  const RH = 30, GAP = 26, X_BUS = 180, X_ID = 210, X_SUB = 330, X_DJ = 370, X_TXT = 420;
  let y = 30, out = '';
  const idYs = [];
  for (const d of tab.ids) {
    const n = Math.max(d.circuits.length, 1);
    const top = y, mid = y + ((n - 1) * RH) / 2;
    idYs.push(mid);
    out += `<line x1="${X_BUS}" y1="${mid}" x2="${X_ID}" y2="${mid}"/>
      <rect x="${X_ID}" y="${mid - 22}" width="96" height="44" rx="4" fill="${d.type === 'A' ? '#e0e7ff' : '#fff'}"/>
      <text x="${X_ID + 48}" y="${mid - 6}" text-anchor="middle" font-size="12" font-weight="800" stroke="none" fill="#111827">${d.id} · type ${d.type}</text>
      <text x="${X_ID + 48}" y="${mid + 11}" text-anchor="middle" font-size="11" stroke="none" fill="#111827">${d.calibre} A · 30 mA</text>
      <line x1="${X_ID + 96}" y1="${mid}" x2="${X_SUB}" y2="${mid}"/>
      ${n > 1 ? `<line x1="${X_SUB}" y1="${top}" x2="${X_SUB}" y2="${top + (n - 1) * RH}"/>` : ''}`;
    d.circuits.forEach((c, i) => {
      const cy = top + i * RH;
      const color = colorOf(circuits, c);
      const aux = tab.aux.filter((a) => a.circuitId === c.id).map((a) => (a.kind === 'hc' ? ' + contacteur HC' : ' + télérupteur')).join('');
      const L = longueurs.get(c.id);
      out += `<line x1="${X_SUB}" y1="${cy}" x2="${X_DJ}" y2="${cy}"/>
        <rect x="${X_DJ}" y="${cy - 8}" width="22" height="16" fill="#fff"/><line x1="${X_DJ + 3}" y1="${cy + 6}" x2="${X_DJ + 19}" y2="${cy - 6}"/>
        <line x1="${X_DJ + 22}" y1="${cy}" x2="${X_TXT - 6}" y2="${cy}" stroke="${color}" stroke-width="3"/>
        <text x="${X_TXT}" y="${cy + 4}" font-size="12" stroke="none" fill="#111827"><tspan font-weight="800">${c.calibre} A</tspan> · ${fmtNum(c.section)} mm² · ${esc(c.nom)}${aux}${L ? ` · ${L} m` : ''}</text>`;
    });
    y += n * RH + GAP;
  }
  const H = Math.max(y, 140);
  const first = idYs[0] ?? 60, last = idYs[idYs.length - 1] ?? 60, mid = (first + last) / 2;
  out = `<rect x="16" y="${mid - 34}" width="128" height="68" rx="6" fill="#fef3c7"/>
    <text x="80" y="${mid - 12}" text-anchor="middle" font-size="11" font-weight="800" stroke="none" fill="#111827">Disjoncteur de</text>
    <text x="80" y="${mid + 3}" text-anchor="middle" font-size="11" font-weight="800" stroke="none" fill="#111827">branchement</text>
    <text x="80" y="${mid + 20}" text-anchor="middle" font-size="10.5" stroke="none" fill="#111827">500 mA (AGCP)</text>
    <line x1="144" y1="${mid}" x2="${X_BUS}" y2="${mid}"/>
    <line x1="${X_BUS}" y1="${first}" x2="${X_BUS}" y2="${last}" stroke-width="3"/>` + out;
  return `<svg class="unifilaire-svg" viewBox="0 0 980 ${H}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif" stroke="#111827" stroke-width="1.6" fill="none">${out}</svg>`;
}

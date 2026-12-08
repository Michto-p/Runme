import { CIRCUITS, dimensionner, chuteTension, intensite, differentiels, SECTIONS } from '../calc.js';
import { esc, fmtNum, num, $, $$ } from '../utils.js';

const sel = (name, opts, val) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

export function calculsView() {
  return {
    title: 'Calculs',
    html: `
      <header class="head"><h1>Calculs électriques</h1></header>
      <p class="muted small">Résultats instantanés, à titre d’aide. Ils ne remplacent pas une note de calcul : vérifiez selon le mode de pose, la température et la norme NF C 15-100 en vigueur.</p>

      <section class="card" data-calc="section">
        <h3>Section de câble et chute de tension</h3>
        <form class="grid3">
          <label class="field">Réseau${sel('reseau', [['mono', 'Monophasé 230 V'], ['tri', 'Triphasé 400 V']], 'mono')}</label>
          <label class="field">Donnée${sel('mode', [['P', 'Puissance (W)'], ['I', 'Intensité (A)']], 'P')}</label>
          <label class="field"><span data-vlabel>Puissance (W)</span><input name="valeur" inputmode="decimal" value="3500"></label>
          <label class="field">Longueur du câble (m)<input name="longueur" inputmode="decimal" value="25"></label>
          <label class="field">cos φ<input name="cosphi" inputmode="decimal" value="1"></label>
          <label class="field">Conducteur${sel('metal', [['cu', 'Cuivre'], ['al', 'Aluminium']], 'cu')}</label>
          <label class="field">Usage (chute admise)${sel('limite', [['5', 'Autres usages : 5 %'], ['3', 'Éclairage : 3 %']], '5')}</label>
        </form>
        <div class="calc-out" data-out></div>
        <details><summary>Chute de tension pour chaque section</summary><div data-table></div></details>
      </section>

      <section class="card" data-calc="conv">
        <h3>Puissance ↔ intensité</h3>
        <form class="grid3">
          <label class="field">Puissance (W)<input name="p" inputmode="decimal" value="7400"></label>
          <label class="field">Réseau${sel('reseau', [['mono', 'Monophasé 230 V'], ['tri', 'Triphasé 400 V']], 'mono')}</label>
          <label class="field">cos φ<input name="cosphi" inputmode="decimal" value="1"></label>
        </form>
        <div class="calc-out" data-out></div>
      </section>

      <section class="card" data-calc="diff">
        <h3>Interrupteurs différentiels (logement)</h3>
        <form class="grid3"><label class="field">Surface habitable (m²)<input name="s" inputmode="decimal" value="85"></label></form>
        <div class="calc-out" data-out></div>
      </section>

      <section class="card">
        <h3>Circuits types (habitation)</h3>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Circuit</th><th>Section Cu</th><th>Disjoncteur</th><th>Remarque</th></tr></thead>
          <tbody>${CIRCUITS.map((c) => `<tr><td>${esc(c.usage)}</td><td>${c.section}</td><td>${c.protection}</td><td class="muted small">${esc(c.remarque)}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>`,
    bind(root) {
      const read = (form) => Object.fromEntries(new FormData(form));

      const sec = $('[data-calc="section"]', root);
      const runSection = () => {
        const v = read($('form', sec));
        const tri = v.reseau === 'tri';
        $('[data-vlabel]', sec).textContent = v.mode === 'P' ? 'Puissance (W)' : 'Intensité (A)';
        const cosphi = num(v.cosphi) || 1;
        const courant = v.mode === 'P' ? intensite({ puissance: num(v.valeur), tri, cosphi }) : num(v.valeur);
        const longueur = num(v.longueur);
        const alu = v.metal === 'al';
        const out = $('[data-out]', sec);
        if (!(courant > 0 && longueur > 0)) { out.innerHTML = 'Renseignez la puissance (ou l’intensité) et la longueur.'; return; }
        const r = dimensionner({ courant, longueur, cosphi, tri, alu, limitePct: num(v.limite) });
        out.innerHTML = r.erreur
          ? `<span class="neg">${r.erreur}</span> (Ib = ${fmtNum(courant, 1)} A)`
          : `<div class="big-result"><div><small>Section mini</small><strong>${fmtNum(r.section)} mm²</strong></div>
              <div><small>Protection</small><strong>${r.calibre} A</strong></div>
              <div><small>Chute de tension</small><strong>${fmtNum(r.chute.pct, 2)} %</strong><small>${fmtNum(r.chute.volts, 1)} V</small></div>
              <div><small>Courant d’emploi</small><strong>${fmtNum(courant, 1)} A</strong></div></div>
             <p class="small muted">Section imposée par ${r.limitePar === 'protection' ? 'le calibre de protection' : 'la chute de tension (longueur)'}.</p>`;
        $('[data-table]', sec).innerHTML = `<div class="table-wrap"><table class="table"><thead><tr><th>Section</th><th>Chute</th><th></th></tr></thead><tbody>${
          SECTIONS.filter((s) => !alu || s >= 10).slice(0, 10).map((s) => {
            const ct = chuteTension({ courant, longueur, section: s, cosphi, tri, alu });
            return `<tr class="${!r.erreur && s === r.section ? 'hl' : ''}"><td>${fmtNum(s)} mm²</td><td>${fmtNum(ct.pct, 2)} % (${fmtNum(ct.volts, 1)} V)</td><td>${ct.pct <= num(v.limite) ? '✔' : '✖'}</td></tr>`;
          }).join('')}</tbody></table></div>`;
      };

      const conv = $('[data-calc="conv"]', root);
      const runConv = () => {
        const v = read($('form', conv));
        const tri = v.reseau === 'tri';
        const i = intensite({ puissance: num(v.p), tri, cosphi: num(v.cosphi) || 1 });
        $('[data-out]', conv).innerHTML = `<div class="big-result"><div><small>Intensité</small><strong>${fmtNum(i, 1)} A</strong></div>
          <div><small>Puissance apparente</small><strong>${fmtNum(num(v.p) / (num(v.cosphi) || 1) / 1000, 2)} kVA</strong></div></div>`;
      };

      const diff = $('[data-calc="diff"]', root);
      const runDiff = () => {
        const r = differentiels(num(read($('form', diff)).s));
        $('[data-out]', diff).innerHTML = `<div class="big-result"><div><small>Nombre mini</small><strong>${r.nombre} × ${r.calibre}</strong></div></div><p class="small">${r.detail}</p>`;
      };

      for (const [el, fn] of [[sec, runSection], [conv, runConv], [diff, runDiff]]) {
        const f = $('form', el);
        f.addEventListener('input', fn); f.addEventListener('change', fn); f.addEventListener('submit', (e) => e.preventDefault());
        fn();
      }
      $$('input[inputmode]', root).forEach((i) => i.addEventListener('focus', () => i.select()));
    },
  };
}

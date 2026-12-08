// Bibliothèque : articles (tarifs fournisseurs) et ouvrages (articles + main d'œuvre).
import { db, save, saveNow, vente, ouvrage, articlesById } from '../store.js';
import { articleNet } from '../pricing.js';
import { esc, eur, fmtNum, num, matches, uid, toast, $, $$, pickFile, readText, parseCSV, toCSV, download, norm } from '../utils.js';
import { icon } from '../icons.js';

export function biblioView(tab = 'ouvrages') {
  let q = '';
  const isO = tab === 'ouvrages';

  const rows = () => {
    if (isO) {
      return db().ouvrages.filter((o) => !q || matches(`${o.nom} ${o.famille}`, q))
        .sort((a, b) => (a.famille || '').localeCompare(b.famille || '') || a.nom.localeCompare(b.nom))
        .map((o) => {
          const c = ouvrage(o);
          return `<a class="row" href="#/ouvrage/${o.id}"><div class="row-main"><strong>${esc(o.nom)}</strong>
            <div class="muted small">${esc(o.famille || '—')} · ${o.composants.length} article(s) · ${fmtNum(o.heures)} h</div></div>
            <div class="row-side"><strong>${eur(c.vente)}</strong><small class="muted">coût ${eur(c.cout)}</small></div></a>`;
        }).join('') || '<div class="empty">Aucun ouvrage.</div>';
    }
    const arts = db().articles.filter((a) => !q || matches(`${a.ref} ${a.designation} ${a.famille} ${a.fournisseur}`, q));
    return arts.slice(0, 300).map((a) => `<a class="row" href="#/article/${a.id}"><div class="row-main"><strong>${esc(a.designation)}</strong>
        <div class="muted small">${esc(a.ref)} · ${esc(a.fournisseur || '')} · ${esc(a.famille || '')}</div></div>
        <div class="row-side"><strong>${eur(vente(a))}<small class="muted">/${esc(a.unite)}</small></strong><small class="muted">net ${eur(articleNet(a))}${a.remise ? ` (-${fmtNum(a.remise)} %)` : ''}</small></div></a>`).join('')
      + (arts.length > 300 ? `<div class="empty small">${arts.length - 300} autres résultats : affinez la recherche.</div>` : '')
      || '<div class="empty">Aucun article.</div>';
  };

  return {
    title: 'Bibliothèque',
    html: `
      <header class="head"><h1>Bibliothèque</h1>
        <button class="btn primary" data-new>${icon('plus')} ${isO ? 'Nouvel ouvrage' : 'Nouvel article'}</button></header>
      <div class="tabs"><a href="#/biblio/ouvrages" class="${isO ? 'on' : ''}">Ouvrages (${db().ouvrages.length})</a>
        <a href="#/biblio/articles" class="${!isO ? 'on' : ''}">Articles (${db().articles.length})</a></div>
      <p class="muted small">${isO
        ? 'Un ouvrage regroupe le matériel et le temps de pose : ajouté au devis en un clic, il est chiffré avec votre taux horaire et votre coefficient.'
        : 'Importez les tarifs de n’importe quel fournisseur (CSV), appliquez vos remises : les prix de vente se calculent tout seuls.'}</p>
      <div class="toolbar">
        <label class="search">${icon('search')}<input type="search" placeholder="Rechercher…" data-q></label>
        ${!isO ? `<div class="chips">
          <button class="chip" data-import>${icon('upload')} Importer un tarif CSV</button>
          <button class="chip" data-remise>Remise fournisseur</button>
          <button class="chip" data-export>${icon('download')} Exporter</button></div>` : ''}
      </div>
      <div class="list" data-list>${rows()}</div>`,
    bind(root) {
      $('[data-q]', root).addEventListener('input', (e) => { q = e.target.value; $('[data-list]', root).innerHTML = rows(); });
      $('[data-new]', root).addEventListener('click', () => {
        if (isO) {
          const o = { id: uid(), nom: 'Nouvel ouvrage', famille: '', unite: 'u', heures: 1, prixVente: 0, usage: 0, composants: [] };
          db().ouvrages.push(o); saveNow(); location.hash = `#/ouvrage/${o.id}`;
        } else {
          const a = { id: uid(), ref: '', designation: 'Nouvel article', unite: 'u', famille: '', fournisseur: '', prixBrut: 0, remise: 0, coef: 0, prixVente: 0 };
          db().articles.push(a); saveNow(); location.hash = `#/article/${a.id}`;
        }
      });
      if (isO) return;
      $('[data-import]', root).addEventListener('click', importCSV);
      $('[data-export]', root).addEventListener('click', () => {
        const rows = [['Référence', 'Désignation', 'Unité', 'Famille', 'Fournisseur', 'Prix brut', 'Remise %', 'Prix net', 'Prix vente HT']];
        for (const a of db().articles) rows.push([a.ref, a.designation, a.unite, a.famille, a.fournisseur, fmtNum(a.prixBrut, 4), fmtNum(a.remise), fmtNum(articleNet(a), 4), fmtNum(vente(a), 4)]);
        download('articles.csv', toCSV(rows), 'text/csv');
      });
      $('[data-remise]', root).addEventListener('click', () => {
        const fournisseurs = [...new Set(db().articles.map((a) => a.fournisseur).filter(Boolean))];
        const f = prompt(`Fournisseur concerné (${fournisseurs.join(', ')}) :`, fournisseurs[0] || '');
        if (f === null) return;
        const fam = prompt('Famille (laisser vide pour toutes) :', '');
        if (fam === null) return;
        const r = prompt('Remise en % :', '0');
        if (r === null) return;
        let n = 0;
        for (const a of db().articles) {
          if (norm(a.fournisseur) === norm(f) && (!fam || norm(a.famille) === norm(fam))) { a.remise = num(r); n++; }
        }
        saveNow(); $('[data-list]', root).innerHTML = rows(); toast(`Remise appliquée à ${n} article(s)`);
      });
    },
  };
}

// Repère les colonnes d'un tarif quel que soit le fournisseur.
const COLS = {
  ref: ['ref', 'reference', 'code', 'code article', 'ref fabricant', 'reference fabricant', 'article'],
  designation: ['designation', 'libelle', 'description', 'libelle article', 'nom'],
  prixBrut: ['prix', 'prix brut', 'tarif', 'prix public', 'pu', 'prix ht', 'prix unitaire', 'tarif brut', 'prix de base'],
  remise: ['remise', 'remise %'],
  unite: ['unite', 'u', 'conditionnement unite'],
  famille: ['famille', 'categorie', 'rubrique', 'gamme'],
  fournisseur: ['fournisseur', 'marque', 'fabricant'],
};

async function importCSV() {
  const file = await pickFile('.csv,.txt,text/csv');
  if (!file) return;
  const rows = parseCSV(await readText(file));
  if (rows.length < 2) return alert('Fichier vide ou illisible. Depuis Excel : Fichier > Enregistrer sous > CSV (séparateur point-virgule).');
  const header = rows[0].map((h) => norm(h).replace(/[^a-z0-9 %]/g, ' ').replace(/\s+/g, ' ').trim());
  const idx = {};
  for (const [k, names] of Object.entries(COLS)) {
    idx[k] = header.findIndex((h) => names.includes(h));
    if (idx[k] < 0) idx[k] = header.findIndex((h) => names.some((n) => n.length > 3 && h.includes(n)));
  }
  if (idx.designation < 0 || idx.prixBrut < 0) {
    return alert(`Colonnes non reconnues.\nIl faut au minimum une colonne « Désignation » et une colonne « Prix ».\nColonnes trouvées : ${rows[0].join(' | ')}`);
  }
  const fournisseurDefaut = idx.fournisseur < 0 ? prompt('Nom du fournisseur pour ce tarif :', file.name.replace(/\.\w+$/, '')) : '';
  if (fournisseurDefaut === null) return;
  const remiseDefaut = idx.remise < 0 ? num(prompt('Remise à appliquer sur ce tarif (%) :', '0')) : 0;

  const byKey = new Map(db().articles.map((a) => [norm(a.fournisseur) + '|' + norm(a.ref || a.designation), a]));
  let ajout = 0, maj = 0;
  for (const r of rows.slice(1)) {
    const get = (k) => (idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '');
    const designation = get('designation');
    if (!designation) continue;
    const fields = {
      ref: get('ref'), designation, unite: get('unite') || 'u', famille: get('famille'),
      fournisseur: get('fournisseur') || fournisseurDefaut, prixBrut: num(get('prixBrut')),
      remise: idx.remise >= 0 ? num(get('remise')) : remiseDefaut,
    };
    const key = norm(fields.fournisseur) + '|' + norm(fields.ref || designation);
    const ex = byKey.get(key);
    if (ex) { Object.assign(ex, fields); maj++; }
    else { const a = { id: uid(), coef: 0, prixVente: 0, ...fields }; db().articles.push(a); byKey.set(key, a); ajout++; }
  }
  saveNow();
  alert(`Import terminé : ${ajout} article(s) ajouté(s), ${maj} mis à jour.`);
  location.hash = '#/biblio/articles';
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

// ---------------------------------------------------------------- Fiches
const fieldNum = (obj, k, label, hint = '') =>
  `<label class="field">${label}<input data-k="${k}" data-num inputmode="decimal" value="${fmtNum(obj[k], 4)}">${hint ? `<small class="muted">${hint}</small>` : ''}</label>`;
const fieldTxt = (obj, k, label, list = '') =>
  `<label class="field">${label}<input data-k="${k}" value="${esc(obj[k])}" ${list ? `list="${list}"` : ''}></label>`;
const datalist = (id, values) => `<datalist id="${id}">${[...new Set(values.filter(Boolean))].map((v) => `<option value="${esc(v)}">`).join('')}</datalist>`;

function bindFields(root, obj, onChange) {
  $$('[data-k]', root).forEach((el) => el.addEventListener('input', () => {
    obj[el.dataset.k] = el.hasAttribute('data-num') ? num(el.value) : el.value;
    save(); onChange?.();
  }));
}

export function articleEditView(id) {
  const a = db().articles.find((x) => x.id === id);
  if (!a) return { html: '<div class="empty">Article introuvable. <a href="#/biblio/articles">Retour</a></div>' };
  const used = db().ouvrages.filter((o) => o.composants.some((c) => c.articleId === id));
  const coef = db().settings.coefMateriel;
  return {
    title: a.designation,
    html: `
      <header class="head"><a class="btn ghost" href="#/biblio/articles">${icon('back')}</a><h1>Article</h1>
        <button class="btn ghost danger" data-del>${icon('trash')}</button></header>
      <section class="card grid2">
        ${fieldTxt(a, 'designation', 'Désignation')}
        ${fieldTxt(a, 'ref', 'Référence')}
        ${fieldTxt(a, 'fournisseur', 'Fournisseur', 'dl-f')}
        ${fieldTxt(a, 'famille', 'Famille', 'dl-fam')}
        ${fieldTxt(a, 'unite', 'Unité (u, m, ml, forfait…)')}
      </section>
      <section class="card grid2">
        ${fieldNum(a, 'prixBrut', 'Prix brut fournisseur HT (€)')}
        ${fieldNum(a, 'remise', 'Remise obtenue (%)')}
        ${fieldNum(a, 'coef', 'Coefficient de vente', `0 = coefficient général (${fmtNum(coef)})`)}
        ${fieldNum(a, 'prixVente', 'Prix de vente forcé HT (€)', '0 = calculé automatiquement')}
        <div class="calc-out" data-out></div>
      </section>
      ${used.length ? `<p class="muted small">Utilisé dans : ${used.map((o) => `<a href="#/ouvrage/${o.id}">${esc(o.nom)}</a>`).join(', ')}</p>` : ''}
      ${datalist('dl-f', db().articles.map((x) => x.fournisseur))}${datalist('dl-fam', db().articles.map((x) => x.famille))}`,
    bind(root) {
      const out = () => {
        const net = articleNet(a), v = vente(a);
        $('[data-out]', root).innerHTML = `Prix net <strong>${eur(net)}</strong> → prix de vente <strong>${eur(v)}</strong> HT / ${esc(a.unite)}
          ${net > 0 ? `· marge ${fmtNum(((v - net) / v) * 100, 0)} %` : ''}`;
      };
      bindFields(root, a, out); out();
      $('[data-del]', root).addEventListener('click', () => {
        if (!confirm(used.length ? `Cet article est utilisé dans ${used.length} ouvrage(s), il en sera retiré. Supprimer ?` : 'Supprimer cet article ?')) return;
        for (const o of used) o.composants = o.composants.filter((c) => c.articleId !== id);
        db().articles.splice(db().articles.indexOf(a), 1); saveNow(); location.hash = '#/biblio/articles';
      });
    },
  };
}

export function ouvrageEditView(id) {
  const o = db().ouvrages.find((x) => x.id === id);
  if (!o) return { html: '<div class="empty">Ouvrage introuvable. <a href="#/biblio/ouvrages">Retour</a></div>' };
  const s = db().settings;

  const compHTML = () => {
    const map = articlesById();
    return o.composants.map((c, i) => {
      const a = map.get(c.articleId);
      if (!a) return '';
      return `<div class="comp" data-i="${i}"><span>${esc(a.designation)}<small class="muted"> · ${eur(articleNet(a))}/${esc(a.unite)}</small></span>
        <input data-q inputmode="decimal" value="${fmtNum(c.qte, 3)}" aria-label="Quantité"><small class="muted">${esc(a.unite)}</small>
        <button class="ibtn danger" data-rm aria-label="Retirer">${icon('x')}</button></div>`;
    }).join('') || '<div class="empty small">Aucun article : recherchez-en un ci-dessous.</div>';
  };

  return {
    title: o.nom,
    html: `
      <header class="head"><a class="btn ghost" href="#/biblio/ouvrages">${icon('back')}</a><h1>Ouvrage</h1>
        <button class="btn ghost" data-dup title="Dupliquer">${icon('copy')}</button>
        <button class="btn ghost danger" data-del>${icon('trash')}</button></header>
      <section class="card grid2">
        ${fieldTxt(o, 'nom', 'Nom (tel qu’il apparaîtra sur le devis)')}
        ${fieldTxt(o, 'famille', 'Famille', 'dl-ofam')}
        ${fieldTxt(o, 'unite', 'Unité')}
        ${fieldNum(o, 'heures', 'Temps de main d’œuvre (heures)', `Taux horaire : ${eur(s.tauxHoraire)}/h`)}
        ${fieldNum(o, 'prixVente', 'Prix de vente forcé HT (€)', '0 = calculé automatiquement')}
      </section>
      <section class="card">
        <h3>Matériel</h3>
        <div data-comps>${compHTML()}</div>
        <div class="adder">
          <label class="search">${icon('search')}<input type="search" data-search placeholder="Ajouter un article…" autocomplete="off"></label>
          <div class="results" data-results hidden></div>
        </div>
      </section>
      <div class="calc-out card" data-out></div>
      ${datalist('dl-ofam', db().ouvrages.map((x) => x.famille))}`,
    bind(root) {
      const out = () => {
        const c = ouvrage(o);
        $('[data-out]', root).innerHTML = `Matériel ${eur(c.matVente)} + main d’œuvre ${eur(c.moVente)} = <strong>${eur(c.calcule)} HT</strong>
          ${Number(o.prixVente) > 0 ? ` · prix forcé <strong>${eur(c.vente)}</strong>` : ''}
          <br><span class="muted small">Coût de revient ${eur(c.cout)} · marge ${eur(c.vente - c.cout)} (${c.vente > 0 ? fmtNum(((c.vente - c.cout) / c.vente) * 100, 0) : 0} %)</span>`;
      };
      const comps = $('[data-comps]', root);
      const redraw = () => { comps.innerHTML = compHTML(); out(); };
      bindFields(root, o, out); out();
      comps.addEventListener('input', (e) => {
        if (!e.target.matches('[data-q]')) return;
        o.composants[+e.target.closest('.comp').dataset.i].qte = num(e.target.value); save(); out();
      });
      comps.addEventListener('click', (e) => {
        if (!e.target.closest('[data-rm]')) return;
        o.composants.splice(+e.target.closest('.comp').dataset.i, 1); saveNow(); redraw();
      });
      const input = $('[data-search]', root), res = $('[data-results]', root);
      let found = [];
      input.addEventListener('input', () => {
        const q = input.value.trim();
        found = q ? db().articles.filter((a) => matches(`${a.ref} ${a.designation} ${a.famille} ${a.fournisseur}`, q)).slice(0, 20) : [];
        res.hidden = !q;
        res.innerHTML = found.map((a, i) => `<button class="result" data-r="${i}"><span class="r-label">${esc(a.designation)}<small class="muted">${esc(a.ref)} · ${esc(a.fournisseur)}</small></span><strong>${eur(articleNet(a))}</strong></button>`).join('')
          || '<div class="empty small">Aucun article. Créez-le dans l’onglet Articles.</div>';
      });
      const add = (a) => {
        const ex = o.composants.find((c) => c.articleId === a.id);
        if (ex) ex.qte = num(ex.qte) + 1; else o.composants.push({ articleId: a.id, qte: 1 });
        saveNow(); redraw(); input.value = ''; res.hidden = true; input.focus();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); add(found[0]); } });
      res.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) add(found[+b.dataset.r]); });
      $('[data-dup]', root).addEventListener('click', () => {
        const copy = { ...structuredClone(o), id: uid(), nom: o.nom + ' (copie)', usage: 0 };
        db().ouvrages.push(copy); saveNow(); location.hash = `#/ouvrage/${copy.id}`;
      });
      $('[data-del]', root).addEventListener('click', () => {
        if (!confirm('Supprimer cet ouvrage ? Les devis existants ne sont pas modifiés.')) return;
        db().ouvrages.splice(db().ouvrages.indexOf(o), 1); saveNow(); location.hash = '#/biblio/ouvrages';
      });
    },
  };
}

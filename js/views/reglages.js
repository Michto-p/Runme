import { db, save, saveNow, replaceAll, resetAll } from '../store.js';
import { esc, fmtNum, num, $, $$, toast, download, pickFile, readText, imageToDataURL, today } from '../utils.js';
import { icon } from '../icons.js';

const T = (s, k, label, attrs = '') => `<label class="field">${label}<input data-k="${k}" value="${esc(s[k])}" ${attrs}></label>`;
const N = (s, k, label, hint = '') => `<label class="field">${label}<input data-k="${k}" data-num inputmode="decimal" value="${fmtNum(s[k], 4)}">${hint ? `<small class="muted">${hint}</small>` : ''}</label>`;

export function reglagesView() {
  const s = db().settings;
  return {
    title: 'Réglages',
    html: `
      <header class="head"><h1>Réglages</h1></header>

      <section class="card">
        <h3>Mon entreprise</h3>
        <div class="logo-row">
          <div class="logo-box" data-logo>${s.logo ? `<img src="${s.logo}" alt="Logo">` : '<span class="muted small">Pas de logo</span>'}</div>
          <button class="btn" data-setlogo>${icon('upload')} Choisir un logo</button>
          ${s.logo ? '<button class="btn ghost danger" data-rmlogo>Retirer</button>' : ''}
        </div>
        <div class="grid2">
          ${T(s, 'nom', 'Nom commercial')}
          ${T(s, 'forme', 'Forme juridique (EI, SARL, SAS…)')}
          ${T(s, 'adresse', 'Adresse')}
          <div class="grid2 tight">${T(s, 'cp', 'Code postal', 'inputmode="numeric"')}${T(s, 'ville', 'Ville')}</div>
          ${T(s, 'tel', 'Téléphone', 'type="tel"')}
          ${T(s, 'email', 'E-mail', 'type="email"')}
          ${T(s, 'siret', 'SIRET', 'inputmode="numeric"')}
          ${T(s, 'tvaIntra', 'N° TVA intracommunautaire (vide = TVA non applicable, art. 293 B du CGI)')}
          ${T(s, 'rcs', 'RCS / RNE')}
          ${T(s, 'iban', 'IBAN (affiché sur les factures)')}
        </div>
        <h3>Assurance décennale (mention obligatoire)</h3>
        <div class="grid3">${T(s, 'assureur', 'Assureur')}${T(s, 'police', 'N° de contrat')}${T(s, 'zone', 'Zone couverte')}</div>
      </section>

      <section class="card">
        <h3>Chiffrage</h3>
        <div class="grid3">
          ${N(s, 'tauxHoraire', 'Taux horaire de vente HT (€)')}
          ${N(s, 'coutHoraire', 'Coût horaire réel (€)', 'Salaire chargé, pour calculer la marge')}
          ${N(s, 'coefMateriel', 'Coefficient matériel', 'Prix de vente = prix net × coefficient')}
          <label class="field">TVA par défaut<select data-k="tva" data-num>${[20, 10, 5.5, 0].map((v) => `<option value="${v}" ${Number(s.tva) === v ? 'selected' : ''}>${fmtNum(v)} %</option>`).join('')}</select></label>
          ${N(s, 'validiteJours', 'Validité des devis (jours)')}
          ${N(s, 'delaiPaiement', 'Délai de paiement (jours)')}
          ${N(s, 'acompte', 'Acompte proposé (%)')}
        </div>
        <label class="field">Conditions par défaut des devis<textarea data-k="conditions" rows="2">${esc(s.conditions)}</textarea></label>
        <label class="field">Mentions des factures<textarea data-k="mentionsFacture" rows="3">${esc(s.mentionsFacture)}</textarea></label>
      </section>

      <section class="card">
        <h3>Mes données</h3>
        <p class="muted small">Tout est enregistré sur cet appareil, sans compte ni abonnement. Faites une sauvegarde régulièrement pour la conserver ou la transférer sur un autre appareil.</p>
        <div class="chips">
          <button class="btn" data-export>${icon('download')} Sauvegarder (fichier)</button>
          <button class="btn" data-import>${icon('upload')} Restaurer une sauvegarde</button>
          <button class="btn ghost danger" data-reset>Tout effacer</button>
        </div>
      </section>`,
    bind(root) {
      $$('[data-k]', root).forEach((el) => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
        s[el.dataset.k] = el.hasAttribute('data-num') ? num(el.value) : el.value; save();
      }));
      $('[data-setlogo]', root).addEventListener('click', async () => {
        const f = await pickFile('image/*');
        if (!f) return;
        s.logo = await imageToDataURL(f); saveNow();
        $('[data-logo]', root).innerHTML = `<img src="${s.logo}" alt="Logo">`; toast('Logo enregistré');
      });
      $('[data-rmlogo]', root)?.addEventListener('click', () => { s.logo = ''; saveNow(); $('[data-logo]', root).innerHTML = '<span class="muted small">Pas de logo</span>'; });
      $('[data-export]', root).addEventListener('click', () => {
        download(`volta-sauvegarde-${today()}.json`, JSON.stringify(db()), 'application/json');
      });
      $('[data-import]', root).addEventListener('click', async () => {
        const f = await pickFile('.json,application/json');
        if (!f) return;
        try {
          const d = JSON.parse(await readText(f));
          if (!d.settings || !Array.isArray(d.devis)) throw new Error();
          if (!confirm('Remplacer toutes les données de cet appareil par cette sauvegarde ?')) return;
          replaceAll(d); toast('Sauvegarde restaurée'); location.hash = '#/';
        } catch { alert('Ce fichier n’est pas une sauvegarde valide.'); }
      });
      $('[data-reset]', root).addEventListener('click', () => {
        if (!confirm('Effacer TOUTES les données (clients, devis, factures, bibliothèque) ?')) return;
        if (prompt('Tapez EFFACER pour confirmer') !== 'EFFACER') return;
        resetAll(); location.hash = '#/';
      });
    },
  };
}

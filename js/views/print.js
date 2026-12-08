// Aperçu imprimable (Imprimer → « Enregistrer au format PDF »).
import { db, clientById } from '../store.js';
import { docTotals, lineTotal } from '../pricing.js';
import { esc, eur, fmtDate, fmtNum } from '../utils.js';
import { icon } from '../icons.js';

const nl2br = (s) => esc(s).replace(/\n/g, '<br>');

export function printView(kind, id) {
  const isDevis = kind === 'devis';
  const doc = (isDevis ? db().devis : db().factures).find((d) => d.id === id);
  if (!doc) return { html: '<div class="empty">Document introuvable.</div>' };
  const s = db().settings;
  const c = clientById(doc.clientId) || {};
  const t = docTotals(doc);
  const titre = isDevis ? 'Devis' : doc.type === 'acompte' ? 'Facture d’acompte' : 'Facture';
  const nomClient = [c.societe, [c.prenom, c.nom].filter(Boolean).join(' ')].filter(Boolean).join('<br>');
  const sansTVA = Number(doc.tva) === 0 && !s.tvaIntra;

  const lignes = doc.lignes.map((l) => l.type === 'titre'
    ? `<tr class="p-titre"><td colspan="5">${esc(l.designation)}</td></tr>`
    : `<tr><td>${nl2br(l.designation)}${l.ref ? `<div class="p-ref">${esc(l.ref)}</div>` : ''}</td>
        <td class="r">${fmtNum(l.qte, 3)}</td><td>${esc(l.unite)}</td><td class="r">${eur(l.pu)}</td><td class="r">${eur(lineTotal(l))}</td></tr>`).join('');

  return {
    title: `${titre} ${doc.numero}`,
    html: `
      <div class="print-bar no-print">
        <a class="btn" href="#/${kind}/${doc.id}">${icon('back')} Retour</a>
        <button class="btn primary" data-print>${icon('print')} Imprimer / Enregistrer en PDF</button>
        <span class="muted small">Astuce : choisissez « Enregistrer au format PDF » comme imprimante.</span>
      </div>
      <article class="sheet">
        <header class="p-head">
          <div class="p-ent">
            ${s.logo ? `<img class="p-logo" src="${s.logo}" alt="">` : ''}
            <strong>${esc(s.nom)}</strong>
            <div>${esc(s.adresse)}<br>${esc(s.cp)} ${esc(s.ville)}</div>
            <div>${[s.tel, s.email].filter(Boolean).map(esc).join(' · ')}</div>
          </div>
          <div class="p-doc">
            <h1>${titre}</h1>
            <div>N° <strong>${esc(doc.numero)}</strong></div>
            <div>Date : ${fmtDate(doc.date)}</div>
            ${isDevis && doc.validite ? `<div>Valable jusqu’au ${fmtDate(doc.validite)}</div>` : ''}
            ${!isDevis && doc.echeance ? `<div>Échéance : ${fmtDate(doc.echeance)}</div>` : ''}
          </div>
        </header>
        <div class="p-parties">
          <div class="p-client"><small>Client</small>
            <strong>${nomClient || '—'}</strong>
            <div>${esc(c.adresse || '')}<br>${esc(c.cp || '')} ${esc(c.ville || '')}</div>
            ${c.siret ? `<div>SIRET ${esc(c.siret)}</div>` : ''}
          </div>
          ${doc.objet || doc.chantier ? `<div class="p-objet">${doc.objet ? `<small>Objet</small><strong>${esc(doc.objet)}</strong>` : ''}
            ${doc.chantier ? `<small>Adresse du chantier</small><div>${esc(doc.chantier)}</div>` : ''}</div>` : ''}
        </div>
        <table class="p-table">
          <thead><tr><th>Désignation</th><th class="r">Qté</th><th>U.</th><th class="r">PU HT</th><th class="r">Total HT</th></tr></thead>
          <tbody>${lignes}</tbody>
        </table>
        <div class="p-bottom">
          <div class="p-notes">
            ${doc.notes ? `<p>${nl2br(doc.notes)}</p>` : ''}
            ${!isDevis && s.iban ? `<p><strong>Règlement par virement :</strong> IBAN ${esc(s.iban)}</p>` : ''}
          </div>
          <table class="p-tot">
            ${t.remise ? `<tr><td>Total HT avant remise</td><td>${eur(t.brut)}</td></tr><tr><td>Remise ${fmtNum(doc.remise)} %</td><td>− ${eur(t.remise)}</td></tr>` : ''}
            <tr><td>Total HT</td><td>${eur(t.ht)}</td></tr>
            <tr><td>TVA ${fmtNum(doc.tva)} %</td><td>${eur(t.tva)}</td></tr>
            <tr class="p-ttc"><td>${isDevis ? 'Total TTC' : 'Net à payer TTC'}</td><td>${eur(t.ttc)}</td></tr>
          </table>
        </div>
        ${isDevis ? `<div class="p-sign"><div>Devis reçu avant l’exécution des travaux.<br>Date et signature précédées de la mention « Bon pour accord » :</div><div class="p-sign-box"></div></div>` : ''}
        <footer class="p-foot">
          ${sansTVA ? 'TVA non applicable, art. 293 B du CGI. ' : ''}
          ${!isDevis ? esc(s.mentionsFacture) + '<br>' : ''}
          ${esc(s.nom)}${s.forme ? ' – ' + esc(s.forme) : ''}${s.siret ? ' – SIRET ' + esc(s.siret) : ''}${s.rcs ? ' – ' + esc(s.rcs) : ''}${s.tvaIntra ? ' – TVA ' + esc(s.tvaIntra) : ''}
          ${s.assureur ? `<br>Assurance décennale : ${esc(s.assureur)}${s.police ? ', contrat n° ' + esc(s.police) : ''}${s.zone ? ', couverture : ' + esc(s.zone) : ''}` : ''}
        </footer>
      </article>`,
    bind(root) {
      root.querySelector('[data-print]').addEventListener('click', () => window.print());
    },
  };
}

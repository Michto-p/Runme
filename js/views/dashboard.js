import { db, clientName, newDevis } from '../store.js';
import { docTotals } from '../pricing.js';
import { esc, eur, fmtDate, today } from '../utils.js';
import { icon } from '../icons.js';
import { statutBadge } from './docs.js';

export function dashboardView() {
  const { devis, factures, settings } = db();
  const now = today();
  const annee = now.slice(0, 4), mois = now.slice(0, 7);

  const enAttente = devis.filter((d) => d.statut === 'envoye');
  const montantAttente = enAttente.reduce((s, d) => s + docTotals(d).ht, 0);
  const decides = devis.filter((d) => d.statut === 'accepte' || d.statut === 'refuse');
  const taux = decides.length ? Math.round((devis.filter((d) => d.statut === 'accepte').length / decides.length) * 100) : null;
  const caMois = factures.filter((f) => f.date?.startsWith(mois)).reduce((s, f) => s + docTotals(f).ht, 0);
  const caAnnee = factures.filter((f) => f.date?.startsWith(annee)).reduce((s, f) => s + docTotals(f).ht, 0);
  const impayees = factures.filter((f) => f.statut === 'impayee');
  const retard = impayees.filter((f) => f.echeance && f.echeance < now);
  const montantImpaye = impayees.reduce((s, f) => s + docTotals(f).ttc, 0);

  const recents = [
    ...devis.map((d) => ({ kind: 'devis', d })),
    ...factures.map((d) => ({ kind: 'factures', d })),
  ].sort((a, b) => (b.d.updatedAt || b.d.createdAt || 0) - (a.d.updatedAt || a.d.createdAt || 0)).slice(0, 6);

  const setupNeeded = !settings.siret || settings.nom === 'Mon Entreprise Électricité';

  return {
    title: 'Accueil',
    html: `
      <header class="head"><h1>Bonjour 👋</h1>
        <button class="btn primary big" data-newdevis>${icon('plus')} Nouveau devis</button></header>
      ${setupNeeded ? `<a class="note warn" href="#/reglages">Complétez vos informations d’entreprise (SIRET, assurance décennale, logo…) pour qu’elles apparaissent sur vos devis et factures →</a>` : ''}
      <div class="kpis">
        <a class="kpi" href="#/devis"><span>Devis en attente</span><strong>${eur(montantAttente)}</strong><small>${enAttente.length} devis envoyé(s) · HT</small></a>
        <a class="kpi" href="#/devis"><span>Taux d’acceptation</span><strong>${taux === null ? '—' : taux + ' %'}</strong><small>${decides.length} devis tranché(s)</small></a>
        <a class="kpi" href="#/factures"><span>Facturé ce mois</span><strong>${eur(caMois)}</strong><small>${eur(caAnnee)} HT sur ${annee}</small></a>
        <a class="kpi ${retard.length ? 'alert' : ''}" href="#/factures"><span>Reste à encaisser</span><strong>${eur(montantImpaye)}</strong><small>${impayees.length} facture(s)${retard.length ? ` · <b>${retard.length} en retard</b>` : ''}</small></a>
      </div>
      <div class="quick">
        <a class="btn" href="#/projets">${icon('plan')} Plan & tableau électrique</a>
        <a class="btn" href="#/clients">${icon('clients')} Clients</a>
        <a class="btn" href="#/biblio">${icon('biblio')} Bibliothèque</a>
        <a class="btn" href="#/calculs">${icon('calc')} Calcul de section</a>
      </div>
      <h2>Activité récente</h2>
      <div class="list">${recents.map(({ kind, d }) => `
        <a class="row" href="#/${kind}/${d.id}">
          <div class="row-main"><strong>${esc(d.numero)}</strong> · ${esc(clientName(d.clientId))}
            <div class="muted small">${esc(d.objet || 'Sans objet')} · ${fmtDate(d.date)}</div></div>
          <div class="row-side"><strong>${eur(docTotals(d).ttc)}</strong>${statutBadge(kind, d)}</div></a>`).join('')
        || '<div class="empty">Pas encore de devis. Créez le premier en un clic !</div>'}</div>`,
    bind(root) {
      root.querySelector('[data-newdevis]').addEventListener('click', () => {
        location.hash = `#/devis/${newDevis().id}`;
      });
    },
  };
}

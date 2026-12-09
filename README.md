# Volta : devis, factures et calculs pour électriciens

Une alternative plus simple et plus rapide aux logiciels de chiffrage du type Esabora.
Web app installable (PWA) : elle fonctionne sur PC, tablette et téléphone, **même hors ligne sur chantier**,
sans compte, sans abonnement et sans être liée à un fournisseur.

## Fonctions

- **Plan architectural** : murs (tracé enchaîné, aimantation, épaisseur 7 à 30 cm), pièces rectangulaires ou
  de forme libre (L, polygones), murs générés depuis les pièces, portes, portes doubles, fenêtres, portes-fenêtres,
  baies coulissantes et portes de garage posées sur les murs (sens d'ouverture réglable), cotes.
- **Installation** : ~45 symboles rangés par catégorie avec recherche (éclairage, commandes, prises, électroménager,
  chauffage & volets, communication, sécurité, appareil libre). **Liaisons commande → récepteurs en pointillés**
  (outil « Relier » ou automatique par pièce). **Calques** (archi, cotes, éclairage, prises, chauffage, liaisons…)
  à masquer/afficher, liste des éléments triée par pièce, circuit ou catégorie.
- **Circuits** automatiques selon la NF C 15-100 (8 points lumineux max, prises de cuisine dédiées, un circuit par
  appareil spécialisé, radiateurs regroupés jusqu'à 3 500 W…) ou **manuels** (affecter un point à un circuit, en créer).
- **Tableau électrique éditable** : différentiels (nom, type AC/A/F/B, calibre), circuits (étiquette, section,
  calibre, déplacement entre différentiels, ordre), circuits de réserve, modules (parafoudre, prise, minuterie,
  horloge, délesteur…), rangées de 13 modules avec 20 % de réserve, **étiquettes imprimables** à l'échelle.
  Le schéma unifilaire suit les modifications.
- **Schéma unifilaire** imprimable, **vérification NF C 15-100** (pièces, sections/calibres, type A, liaisons).
- **Devis généré depuis le plan** : points par pièce, câble métré circuit par circuit depuis le tableau, matériel du tableau et main d'œuvre.
- **Devis en quelques secondes** : recherche instantanée (Entrée = ajout), raccourcis vers les ouvrages les plus utilisés,
  touchez un ouvrage une deuxième fois pour augmenter la quantité, boutons + / −, titres de section, lignes libres.
  Totaux HT, TVA (20 / 10 / 5,5 / 0 %) et TTC en direct, avec la marge et les heures de main d'œuvre (non imprimées).
- **PDF / impression** au format A4 avec logo, mentions obligatoires (SIRET, assurance décennale, « Bon pour accord »,
  pénalités de retard, TVA non applicable art. 293 B…).
- **Factures** : facture d'acompte (en %), facture finale depuis le devis avec déduction automatique des acomptes,
  échéances, suivi payé / en retard.
- **Bibliothèque** :
  - *Articles* : import de tarifs **de n'importe quel fournisseur** (CSV), remises par fournisseur et famille, coefficient de vente.
  - *Ouvrages* : matériel + temps de pose, chiffrés avec votre taux horaire. 13 ouvrages courants fournis (prix indicatifs à adapter).
- **Clients** : fiche, appel et e-mail en un geste, historique des devis et factures.
- **Calculs électriques** : section de câble (protection + chute de tension, cuivre / alu, mono / tri),
  puissance ↔ intensité, nombre de différentiels, tableau des circuits types NF C 15-100.
- **Tableau de bord** : devis en attente, taux d'acceptation, chiffre d'affaires, impayés.
- **Sauvegarde / restauration** dans un fichier pour changer d'appareil.

## Démarrer

Aucune installation : ce sont des fichiers statiques.

```bash
npm start          # sert l'appli sur http://localhost:8080
npm test           # tests des calculs (prix, TVA, section de câble…)
```

Pour l'utiliser au quotidien, publiez le dossier sur n'importe quel hébergement statique (GitHub Pages, Netlify…),
ouvrez-le sur votre téléphone puis « Ajouter à l'écran d'accueil ».

## Importer un tarif fournisseur

Dans Excel : *Fichier › Enregistrer sous › CSV (séparateur point-virgule)*. Colonnes reconnues automatiquement :
`Référence`, `Désignation`, `Prix` (ou Tarif / Prix brut), et en option `Unité`, `Famille`, `Remise`, `Fournisseur`.
Réimporter un tarif met à jour les prix des articles existants (même fournisseur et même référence).
Dans un devis existant, le bouton « Mettre à jour les prix » recalcule les lignes.

## Données

Les données sont enregistrées dans le navigateur de l'appareil (localStorage). Pensez à faire une sauvegarde
régulière (Réglages › Sauvegarder). Les calculs électriques sont une aide et ne remplacent pas une note de calcul.

## Structure

```
index.html, sw.js, manifest.webmanifest
css/app.css
js/app.js           navigation
js/store.js         données et numérotation
js/pricing.js       calcul des prix (testé)
js/calc.js          calculs électriques (testé)
js/projet/          plan : symboles, circuits, tableau, métré (testé), dessins SVG
js/views/*.js       écrans
tests/              node --test
```

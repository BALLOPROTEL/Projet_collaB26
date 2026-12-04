# UX-30.9 — Recette finale Collector.shop

Date : 02/12/2026.

## Objectif

Valider la fin de l'issue #30 après la refonte UX/UI progressive, sans changer les contrats API ni les flux microservices.

## Avant

La baseline initiale présentait notamment :

- une interface encore identifiée comme prototype ;
- un shell très technique ;
- des cartes avec pseudo-visuel ;
- des blocs JSON dans les espaces USER / ADMIN ;
- une navigation peu proche d'une marketplace ;
- un rendu responsive minimal.

La baseline détaillée est conservée dans `docs/05-prototype/ux-audit-30.md`.

## Après

La version finale apporte :

- identité visuelle Collector.shop cohérente ;
- header marketplace avec authentification claire ;
- menu profil après connexion ;
- hero éditorial spécifique à Collector.shop ;
- catalogue avec vraies photos facultatives ;
- cartes cohérentes sans photo ni placeholder artificiel ;
- espace USER lisible ;
- formulaire de publication structuré ;
- espace ADMIN sans JSON brut ;
- footer complet ;
- responsive 320 / 390 / 768 / 1440 px ;
- focus clavier visible ;
- skip-link ;
- navigation clavier du menu profil ;
- respect de `prefers-reduced-motion` ;
- états loading / vide / erreur / succès explicites ;
- aucun faux KPI ni faux témoignage.

## Captures générées par la recette E2E

Le job `integration` produit automatiquement dans `test-results/` :

1. `ux-catalogue-desktop.png` — visiteur desktop ;
2. `ux-catalogue-mobile.png` — visiteur mobile ;
3. `ux-cartes-1440.png` / `ux-cartes-390.png` — cartes avec et sans photo ;
4. `ux-user-profile.png` — espace USER ;
5. `ux-user-publish-form.png` — formulaire de publication ;
6. `ux-admin.png` — espace ADMIN.

Ces captures sont conservées dans l'artifact `integration-diagnostics` de GitHub Actions avec le rapport Playwright. Les captures USER et ADMIN sont ciblées sur leurs panneaux respectifs, sans recouvrement par le header. Les captures `ux-cartes-*` utilisent des données de test simulées, les autres parcours utilisent le stack réel.

## Parcours vérifiés

### Visiteur
- catalogue visible ;
- connexion disponible ;
- profil absent ;
- responsive sans débordement horizontal ;
- photos facultatives sans espace vide artificiel.

### USER
- connexion Keycloak ;
- nom affiché dans la navbar ;
- menu profil accessible au clic et au clavier ;
- accès Mon profil ;
- accès Publier une annonce ;
- absence du lien Administration ;
- publication sans photo ;
- publication avec photo ;
- feedback de succès ;
- propagation au catalogue.

### ADMIN
- rôle Administrateur visible ;
- entrée Administration dans le menu profil ;
- vue d'ensemble lisible ;
- statistique réelle des annonces ;
- aucun bloc JSON brut.

## Contrôles qualité

- `npm run lint`
- `npm test`
- `npm run build`
- `npm audit --audit-level=high`
- `scripts/test-microservices.sh`
- `npm run test:redis`
- `npm run test:e2e`

## Critères de fermeture #30

La fermeture est autorisée lorsque :

- la MR finale est fusionnée sur `main` ;
- le pipeline de la MR est vert ;
- le pipeline post-merge de `main` est vert ;
- les branches UX devenues inutiles sont supprimées ;
- les preuves Playwright sont disponibles ;
- aucune régression connue ne reste ouverte.

Les ajustements esthétiques futurs peuvent ensuite être traités comme améliorations séparées sans rouvrir le périmètre fonctionnel de #30.

## Recette de clôture GitHub — 04/12/2026

- Issue de référence : [#18](https://github.com/BALLOPROTEL/Projet_collaB26/issues/18) (ancienne #30 GitLab).
- PR de correction finale : [#31](https://github.com/BALLOPROTEL/Projet_collaB26/pull/31).
- Contrôles supplémentaires : zone privée masquée pour les visiteurs ; contrastes ciblés du profil et du footer (4,5:1 minimum) ; vérification que le header ne masque pas les panneaux capturés.
- La validation visuelle humaine, les nouvelles captures et le pipeline post-merge restent nécessaires avant fermeture. Ces contrôles ciblés ne constituent pas une certification WCAG exhaustive.

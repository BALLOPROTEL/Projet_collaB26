# UX-30.1 : baseline Collector.shop

Référence avant refonte : [`main` · `4542f55e`](https://gitlab.com/BALLOPROTEL/Projet_collaB26/-/commit/4542f55e0d7e85d2ca5e1f69ef557585fd58a7ba), [pipeline de référence #3143459381](https://gitlab.com/BALLOPROTEL/Projet_collaB26/-/pipelines/3143459381). Jobs vérifiés sur ce SHA : validate, quality, integration, performance, tous en succès.

## Parcours et protections

| Profil | Parcours en place | Garde-fou existant |
| --- | --- | --- |
| Visiteur | Consulte le catalogue (titre, description, prix, vendeur) sans connexion ; peut rafraîchir ou lancer la connexion. | Playwright vérifie le titre du catalogue et au moins trois cartes. |
| USER | Connexion Keycloak, lecture de son espace, publication avec titre, description et prix ; recherche de l’annonce dans le catalogue. | Playwright couvre connexion, publication, projection et absence de panneau ADMIN ; `scripts/test-microservices.sh` vérifie aussi le refus API en 403. |
| ADMIN | Connexion Keycloak, panneau ADMIN visible, bouton de contrôle de l’accès aux statistiques. | Playwright couvre l’affichage du panneau et la réponse de la route ADMIN. |

## Constats prouvés

| Constat | Preuve dans le code de référence | Lot |
| --- | --- | --- |
| Le bandeau parle du prototype CESI, des routes privées et de fonctions à tester. | [Rendu et session](../apps/web/src/main.js#L39) | 30.3 |
| Les cartes affichent toutes `✦`, pas une photo. Un succès avec une liste vide n’affiche aucun message. | [Rendu du catalogue](../apps/web/src/main.js#L178) | 30.4 |
| Le formulaire n’a que des placeholders et les deux espaces montrent des sorties dans des blocs `pre`. Le message de publication cite RabbitMQ. | [Formulaire et panneaux](../apps/web/src/main.js#L60), [publication](../apps/web/src/main.js#L229) | 30.5 / 30.6 |
| Les styles répètent les surfaces et textes secondaires (panneaux, cartes, états) ; ils ont un seul breakpoint explicite à 650 px. Ne mutualiser que les motifs récurrents. | [Styles](../apps/web/src/style.css) | 30.2 / 30.6 |
| La CI protège le flux distribué et Redis, mais le test public ne vérifie pas les états vide/erreur ni la présence ou l’absence de photo. | [E2E](../tests/e2e/collector.spec.js), [intégration GitLab](../.gitlab-ci.yml) | 30.4 / 30.8 |

## Captures à produire sur le rendu inchangé

Le test public consigne deux captures de la vraie application montée avec Docker Compose, avec les données de démonstration existantes. Dans le pipeline de cette MR, ouvrir les artefacts du job `integration` : `test-results/**/ux-catalogue-desktop.png` (1440 × 900) et `test-results/**/ux-catalogue-mobile.png` (390 × 844). Inspecter les deux captures avant de cocher la baseline visuelle. Ces captures ne sont pas des maquettes et ne remplacent pas la recette visuelle finale.

## Décision validée pour UX-30.4 : une photo facultative

- Afficher la vignette uniquement si une photo valide se charge. Sans photo, ou si elle ne se charge pas, utiliser la largeur pour le texte : aucun cadre vide, symbole ni image générique.
- Garder le prix et le vendeur au même endroit et ne changer ni l’ordre ni la visibilité des annonces.
- La publication sans photo et la lecture des anciennes annonces restent fonctionnelles. Le catalogue et le formulaire actuels n’ont pas de champ image : l’ajout devra être compatible avec les producteurs existants, la projection RabbitMQ et le cache Redis.
- Tester la photo chargée, absente et indisponible sur écran large et mobile ; tester la publication sans photo et la projection. Avant de coder le stockage, choisir un mode de dépôt contrôlé et documenter le contrat optionnel retenu.

Ce lot ne modifie ni l’interface de production ni les contrats. SonarCloud est suivi séparément dans #37.

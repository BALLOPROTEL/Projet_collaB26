# Démonstration GitHub Actions — Collector.shop

## Pipeline principal

Le fichier [ci.yml](../../.github/workflows/ci.yml) remplace l'exécution GitLab comme pipeline principal. Le fichier GitLab est conservé comme référence historique. Jenkins reste la seconde solution comparative, et Kind la démonstration de déploiement locale.

Sur GitHub, ouvrir [Actions](https://github.com/BALLOPROTEL/Projet_collaB26/actions), sélectionner **Collector.shop CI**, puis une exécution correspondant au commit ou à la Pull Request.

| Job | Contrôles |
|---|---|
| Structure & configuration | Fichiers, realm Keycloak, Docker Compose, Kustomize |
| Lint, unit tests, build & dependency audit | npm ci, ESLint, tests unitaires, build et npm audit high |
| Microservices, Redis & Playwright | Stack Docker isolée, flux distribué, cache Redis, tests E2E |
| Performance smoke test | 30 warm-up, 300 requêtes, 20 concurrentes, p95 ≤ 1500 ms, débit minimal 5 req/s |
| Intentional failure demonstration | Seulement sur déclenchement manuel avec demo_failure |

Les diagnostics sont disponibles en artefacts, avec rétention de sept jours. La stack CI est détruite à la fin de chaque job Docker. Ne pas utiliser de données réelles ou de secrets dans les rapports d'un dépôt public.

## Démonstration rouge

Une fois ce workflow présent sur main, sélectionner **Run workflow**, activer **demo_failure** et lancer sur main. Le job final exécute `npm run ci:demo-failure`, qui doit échouer volontairement. Ne pas modifier le code métier ni contourner les contrôles pour cette démonstration. Un run normal suivant, sans cette option, doit être vert.

## Première preuve

[Exécution 47132988727](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/47132988727) : quatre jobs réussis sur le SHA d6ec9bbf28b1bc8be03d78bd77e31b75c1048217 ; démonstration d'échec ignorée comme attendu. Cette preuve ne couvre pas les commits documentaires ultérieurs. Vérifier à nouveau le SHA final avant fusion.

## Limites

La validation Kustomize n'est pas un déploiement Kind effectif. La configuration Jenkins est contrôlée par Compose, mais son exécution réelle nécessite la recette Jenkins locale. SonarCloud et les contrôles supplémentaires de sécurité restent dans les issues dédiées.

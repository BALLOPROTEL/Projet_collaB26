# Démonstration GitHub Actions — Collector.shop

## Pipeline principal

Le fichier [ci.yml](../../.github/workflows/ci.yml) remplace l'exécution GitLab comme pipeline principal. Le fichier GitLab est conservé comme référence historique. Jenkins reste la seconde solution comparative, et Kind la démonstration de déploiement locale.

Sur GitHub, ouvrir [Actions](https://github.com/BALLOPROTEL/Projet_collaB26/actions), sélectionner **Collector.shop CI**, puis une exécution correspondant au commit ou à la Pull Request.

| Job | Contrôles |
|---|---|
| Structure & configuration | Fichiers, realm Keycloak, Docker Compose, Kustomize |
| Lint, unit tests, build & dependency audit | npm ci, ESLint, tests unitaires, LCOV, build et npm audit high |
| DevSecOps security checks | Gitleaks (snapshot), Semgrep, Trivy config |
| SonarCloud analysis & Quality Gate | Rapport LCOV, analyse CI et attente du gate (en parallèle des scans DevSecOps) |
| Microservices, Redis & Playwright | Build images, Trivy images/SBOM, stack Docker isolée, recette distribuée, API security smoke, Redis, E2E et ZAP baseline |
| Performance smoke test | 30 warm-up, 300 requêtes, 20 concurrentes, p95 ≤ 1500 ms, débit minimal 5 req/s |
| Intentional failure demonstration | Seulement sur déclenchement manuel avec demo_failure |

Les rapports de couverture, d'audit, de sécurité et les diagnostics sont disponibles en artefacts selon la durée de rétention configurée dans chaque job. La stack CI est détruite à la fin de chaque job Docker. Ne pas utiliser de données réelles ou de secrets dans les rapports d'un dépôt public.

## Démonstration rouge

Une fois ce workflow présent sur main, sélectionner **Run workflow**, activer **demo_failure** et lancer sur main. Le job final exécute `npm run ci:demo-failure`, qui doit échouer volontairement. Ne pas modifier le code métier ni contourner les contrôles pour cette démonstration. Un run normal suivant, sans cette option, doit être vert.

## Preuve historique

[Exécution 47132988727](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/47132988727) : quatre jobs réussis sur le SHA d6ec9bbf28b1bc8be03d78bd77e31b75c1048217 ; démonstration d'échec ignorée comme attendu. Cette preuve ne couvre pas les commits documentaires ultérieurs. Vérifier à nouveau le SHA final avant fusion.

## Limites

La validation Kustomize n'est pas un déploiement Kind effectif. La configuration Jenkins est contrôlée par Compose, mais son exécution réelle nécessite la recette Jenkins locale. SonarCloud est intégré en CI dans FINAL-04B ; la première exécution réelle doit être certifiée. Les contrôles de sécurité supplémentaires sont actifs depuis la PR #34 ; le seuil npm laisse passer les vulnérabilités modérées, Trivy applique des exceptions temporaires documentées, et ZAP baseline tolère les avertissements. Un job vert ne signifie pas zéro vulnérabilité.

## FINAL-04A — Recette comparative et preuves

Référence nominale : `620638a30d960aaf86c6b59d125406d8f9e08a72`, [run 48548193651](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48548193651), cinq jobs réussis, job d'échec volontaire ignoré. La démonstration rouge reste à exécuter sur le SHA final de ce chantier.

1. Ouvrir le run nominal sur le commit retenu et montrer les cinq jobs verts, les tests et les rapports.
2. Dans [Collector.shop CI](https://github.com/BALLOPROTEL/Projet_collaB26/actions/workflows/ci.yml), choisir `Run workflow`, branche `main`, `demo_failure=true`. Ou `gh workflow run ci.yml --ref main -f demo_failure=true --repo BALLOPROTEL/Projet_collaB26`.
3. Vérifier le SHA, l'événement `workflow_dispatch`, les cinq jobs normaux SUCCESS, le job `Intentional failure demonstration` FAILURE et le message `DEMO CI FAILURE` avec un code de sortie 1. Un échec dans un autre job ne valide pas cette démonstration.
4. Capturer la vue des jobs et le journal du contrôle bloquant, sans exposer de secrets. Conserver les liens exacts et les preuves hors des artefacts temporaires.
5. Relancer sur le même SHA avec `demo_failure=false` et vérifier cinq jobs SUCCESS et job de démo skipped. Ne pas modifier le code entre les deux exécutions et ne pas changer les protections de branche. La démo manuelle n'est pas une simulation d'une fusion de PR réellement refusée ; elle démontre l'échec du pipeline.

Jenkins devra reproduire le noyau commun (checkout, qualité, tests, build, recette distribuée et contrôle bloquant), sans prétendre que tous les scans ou étapes sont identiques. Les preuves Jenkins et Auth0 sont des recettes distinctes.

## SonarCloud — transition CI-based (FINAL-04B / #25)

Le projet existant est `BALLOPROTEL_Projet_collaB26`, organisation `balloprotel`. Le mode Automatic analysis a été constaté OFF le 10/12/2026. La configuration `sonar-cloud.properties` est partagée avec Jenkins ; le scanner officiel utilise le rapport LCOV déjà produit par le job quality. L'action est épinglée à un commit de release. Le job exige le secret GitHub Actions `SONAR_TOKEN` avec le droit d'analyse sur le projet ; ne jamais ajouter sa valeur au dépôt ou aux logs. En l'absence de token le job échoue explicitement, sans neutraliser les autres contrôles. Les PR provenant d'un fork non autorisé ne reçoivent pas le secret ; les contributions doivent être revues sur une branche interne de confiance avant certification. Ne pas utiliser pull_request_target pour exécuter du code non fiable.

Après activation, le scénario nominal comporte six jobs normaux verts ; le scénario rouge attend aussi le succès du Quality Gate. Les anciennes preuves du 10/12/2026 (5 jobs) restent historiques et valides pour leur SHA. Les métriques SonarCloud de main et de PR sont distinctes ; vérifier la couverture effectivement importée et le SHA analysé. Aucun seuil n'est abaissé. Le statut de branche main doit être contrôlé après fusion, sans prétendre qu'un gate PR vert corrige la dette existante.

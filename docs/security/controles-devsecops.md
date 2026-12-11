# Contrôles de sécurité DevSecOps — GitHub Actions

**Projet : Collector.shop | Sécurité : Oumou | DevOps : Nouhaila | Issue #22 | Version 1.2 — proposition soumise à revue, 11/12/2026**

GitHub Actions est le pipeline principal. Jenkins est une comparaison locale, GitLab CI une archive. Le [document initial du 02/12](https://github.com/BALLOPROTEL/Projet_collaB26/blob/02f2f56da2d81d76f44af2cc8c1892ae505e49a3/docs/security/controles-devsecops.md) et [l'exemple GitLab historique](security-ci.example.yml) sont conservés, non présentés comme une procédure active. Voir la [politique](politique-securite.md) et la [matrice](matrice-risques.md).

## 1. Références et provenance

- Main protégé : `02f2f56da2d81d76f44af2cc8c1892ae505e49a3`, [CI 48634541859](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48634541859), SUCCESS ; six jobs normaux et check externe SonarCloud verts.
- PR documentaire #45 : `42afc6042f72d4414530534de46698a5fb7a2c26`, [CI 48639756222](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48639756222), SUCCESS ; logs sécurité relus, artefacts présents (archives ZIP non inspectées intégralement). SHA distinct de main.
- [Jenkins #3/#4](../04-devops/preuves-cicd-2026-12-10.md) : même SHA historique e6d7284, nominal vert et échec volontaire rouge après contrôles ; ne pas revendiquer les scans propres à Actions dans Jenkins.

## 2. Contrôles et règles réellement exécutés

| Contrôle / job | Règle effective | Preuve / limite |
|---|---|---|
| Structure / validate | Compose, JSON realm, Kustomize | Job vert ; pas une preuve de durcissement complet |
| ESLint, tests, build / quality | Tests et LCOV non vide | Job vert |
| SCA / quality | npm audit --audit-level=high | Job vert ; n'exclut pas les alertes modérées |
| SonarCloud / sonarcloud | Import LCOV, Quality Gate bloquant | Gate vert ; #41 pour dette et divergence des métriques |
| Gitleaks / security | Scan du snapshot git archive HEAD, rapport expurgé, code de retour bloquant | 0 fuite détectée ; historique Git non couvert |
| Semgrep / security | p/security-audit, --strict --error | 0 finding, 31 règles sur 129 fichiers |
| Trivy config / security | HIGH,CRITICAL ; exit 1 | Step vert ; pas une certification de toute configuration |
| Trivy image / integration | HIGH,CRITICAL ; exit 1, ignorefile existant | Step vert après filtrage ; deux exceptions CVE, portée globale à corriger #37 |
| SBOM / integration | CycloneDX par image ; erreur bloque | Step vert ; inventaire, pas une preuve d'absence de CVE |
| API / integration | 5 GET smoke, recette distribuée et E2E | Catalogue public 200 ; /me et /admin/stats sans JWT et JWT invalide 401 ; recette rôles USER/ADMIN |
| OWASP ZAP / integration | Baseline passive locale ; -I ignore le code d'avertissement | 0 FAIL, 1 WARN (10049, 3 occurrences), 67 PASS ; pas un pentest |
| Performance / performance | Seuil p95 et checks du workflow | Job vert ; pas un test DDoS |
| Démo échec / demo_failure | Condition workflow_dispatch et demo_failure | Ignorée normalement ; preuve rouge historique documentée |

Sources : [workflow principal au SHA de référence](https://github.com/BALLOPROTEL/Projet_collaB26/blob/02f2f56da2d81d76f44af2cc8c1892ae505e49a3/.github/workflows/ci.yml), [job sécurité](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48639756222/job/149486359356), [job intégration](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48639756222/job/149486759703).

## 3. Positionnement du pipeline

```mermaid
flowchart TD
  P[Plan : risque et issue GitHub] --> C[Code : branche et PR]
  C --> V[Validate : structure et configuration]
  V --> Q[Quality : lint, tests, build, npm audit]
  Q --> S[Security : Gitleaks, Semgrep, Trivy config]
  Q --> N[SonarCloud : Quality Gate]
  S --> I[Integration : images, Trivy, SBOM, API, E2E, ZAP]
  I --> R[Performance]
  R --> G{Contrôles attendus verts et revue ?}
  N --> G
  G -->|Non| C
  G -->|Oui| M[Fusion main et certification post-fusion]
  M --> O[Monitoring, incidents et retour expérience]
  O --> P
```

Le diagramme représente les dépendances principales et la règle de livraison de l'équipe, pas une assertion que chaque check est configuré comme obligatoire dans les paramètres de protection. Vérifier ces paramètres séparément. La démonstration de panne CI reste volontaire et séparée.

## 4. Rapports et décisions

| Artefact du run 48639756222 | ID | Rétention configurée |
|---|---:|---|
| security-reports | 16453760327 | 14 jours |
| integration-security-reports | 16452867356 | 14 jours |
| dependency-audit | 16452841762 | 14 jours |
| coverage-report | 16452781873 | 7 jours |

Télécharger et conserver les rapports utiles avant expiration dans un espace à accès adapté ; expurger secrets, identifiants et données privées avant partage. Le job vert et la disponibilité de l'archive ne remplacent pas la lecture du rapport. Les rapports sécurité snapshot sont explicitement expurgés ; revue de confidentialité nécessaire pour les autres artefacts.

| Situation | Décision |
|---|---|
| Échec de contrôle obligatoire, rapport absent ou gate rouge | Ne pas livrer ; diagnostiquer et relancer sans modifier les seuils |
| Secret confirmé | Bloquer, révoquer/renouveler, traiter historique |
| Trivy HIGH/CRITICAL | Bloquer selon configuration, traiter exceptions existantes séparément |
| ZAP WARN ou risque modéré | Triage documenté ; ne pas assimiler avertissement ignoré à correction |
| Exception | Périmètre précis, justification, compensations, responsable, échéance, revue ; aucune nouvelle exception ici |

## 5. Travaux ouverts et responsabilités

- **#37 / FINAL-05-C** : PR d'Oumou en brouillon, CI historique verte 48556367907. Ne pas fusionner sans revue sur la base courante. Sur main, même .trivyignore pour toutes les images ; les deux CVE Keycloak expirent le 31/01/2027. Limiter à Keycloak, obtenir rapport non filtré, vérifier truststore et correctif Guava. Aucun remplacement de JAR non validé.
- **#41 / FINAL-05-D** : check main 94,8 % couverture new code, 24 issues, 2 Accepted, zéro hotspot/duplication ; dashboard consulté sur le SHA affiché identique mais 95,44 %, zéro issue/Accepted et 6 risques dépendances. Cette photographie historique est complétée par l'inventaire API du 11/12 (section 7) : 24 issues globales, 0 nouvelle violation selon les métriques ; le libellé historique GitHub reste incohérent et les 11 alertes historiques ne sont pas toutes rapprochées individuellement. PR #45 est documentaire et son 0 % coverage new code n'est pas une preuve de régression.
- **ZAP 10049** : une alerte informative sur trois ressources publiques, aucun exploit reproduit ; #50 propose no-store privé, #58 le contrat JSON. Conserver la règle et le cache photo public ; vérifier la combinaison après fusion.
- **R16** : le JWT du Listing Service vérifie issuer, pas explicitement audience ; le démonstrateur indépendant #44 ne remédie pas au prototype. Définir audience dédiée, tests rejet autre client et recette nominale avant exposition. Préserver les tests de refus et les contrôles de signature.
- **#45 / #3** : recette comparée 12/12 déclarée et logs Auth0 transmis ; archivage Keycloak, héritage Auth0 et avis Oumou sur deux risques HTTP locaux encore requis. Aucun usage en production.
- **FINAL-05-E** : Oumou valide politique, matrice et risques ; Nouhaila confirme les gates et rapports, Yvan les frontières de confiance, Roger les cibles métier, Lead Dev les corrections et la certification. Préparer preuves de soutenance et incident simulé, sans prétendre avoir effectué une recette non observée.

## 6. Comparaison et amélioration continue

GitHub Actions : scans, tests et rapports de référence. Jenkins : qualité, npm audit, SonarCloud et intégration distribuée sur démonstrateur local (socket Docker à privilèges importants, à isoler en production). GitLab : historique uniquement. Voir [comparaison CI/CD](../04-devops/comparaison-cicd.md).

Boucle : identifier les risques → corriger par PR courtes → vérifier le SHA exact → fusion après revue → vérifier main → surveiller → ouvrir un ticket avec preuve et échéance. Aucune baisse de seuil ni suppression artificielle des alertes. Les fonctions paiement, chat, modération et fraude restent des exigences cibles tant qu'elles ne sont pas démontrées. Ce bilan n'est pas une certification de production.

## 7. Point de consolidation — 11/12/2026

Inventaire en lecture seule [run 48741675301](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48741675301), artefact 16499027234, main 02f2f56d : 24 issues globales (6 BLOCKER, 18 MAJOR ; 19 vulnérabilités signalées, 4 code smells, 1 bug), new_violations=0, new coverage 94,7619%, Quality Gate OK. Le filtre alternatif inNewCodePeriod/issueStatuses ne concorde pas ; deux Accepted HTTP vus dans le tableau de bord, non revérifiés individuellement par API. Les six risques de dépendance affichés historiquement sont distincts et ne sont pas déclarés résolus. Ne pas assimiler les 24 issues à 24 exploits avérés ni les résultats des PR à une fermeture sur main.

| PR | SHA (préfixe) | Preuve de CI individuelle | Limites restantes |
|---|---|---|---|
| #48 | 1e5ccd6a | [48644939552](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48644939552) : Kind/monitoring PASS ; 100% new code | Vrai jeton mauvaise audience, realm existant |
| #50 | 16bd86a3 | [48649144548](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48649144548) : monitoring PASS ; 92,6% | Combinaison #58/#62/#67 |
| #53 | 3ee83d87 | [48652081473](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48652081473) : npm audit 0 ; 30 tests ; LCOV 94,07% | Overrides hors plages major, Jenkins réel |
| #56 | 8981451d | [48742117558](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48742117558) : 32 tests + 8 E2E ; 97% | Fusion et analyse main |
| #58 | 09554ec2 | [48746188024](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48746188024) : monitoring PASS ; 38 tests ; 100% | Combinaison cache/proxy |
| #60 | 216cdeb7 | [48748324161](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48748324161) : Kind/monitoring/image Jenkins PASS ; 100% | Migration/rotation, Jenkins réel |
| #62 | bbfb7b13 | [48748616082](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48748616082) : Kind/monitoring PASS ; 4 runtime et 9 SBOM | Lockfile #53, Trivy Keycloak filtré |
| #64 | 901a739c | [48750407399](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48750407399) : legacy isolée ; npm 0 ; Trivy brut 0 HIGH/CRITICAL | Legacy hors prototype |
| #66 | b1f7d895 | [48753475181](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48753475181) : 3 comportements HTTPS PASS | Jenkins réel distinct de l'image |
| #67 | e44b7f50 | [48756119194](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48756119194) : 32 tests, 8 E2E ; 95,7% ; p95 69,80 ms | Combinaison #50/#56 |

Sur le poste du Lead Dev, les commandes docker exec ont confirmé Node 20.20.2, npm 10.8.2, Docker Compose 5.8.1 et Buildx 0.39.1, versions identiques à la recette image #66. La compatibilité de l'outillage #53 est confirmée, mais aucun build Jenkins du code consolidé n'a été exécuté. Les 24 corrections D6 sont certifiées individuellement en CI, 0/24 clôtures confirmées sur main. Aucune fusion n'est autorisée par le présent document.

Ordre proposé : #45/#46, #53/#48, #50/#58/#56/#67, #60/#62/#64/#66, #37 synchronisée, puis certification globale. Adapter selon les validations obligatoires et dépendances, ne pas contourner les règles de protection. Onze fichiers sont partagés entre les PR ; notamment package.json, CI, manifests PostgreSQL/audience, Gateway, imports frontend et tests E2E. Après chaque fusion, préserver les corrections précédentes, vérifier la CI du SHA réel, puis actualiser le registre et les 24 clés Sonar. #60 ne doit pas être fusionnée sans préparation de la migration et recette Jenkins appropriées. Les preuves individuelles ne sont pas une preuve de compatibilité de la combinaison.

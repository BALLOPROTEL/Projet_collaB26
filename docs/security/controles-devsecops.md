# Contrôles de sécurité DevSecOps — GitHub Actions

**Projet : Collector.shop | Sécurité : Oumou | DevOps : Nouhaila | Issue #22 | Version 1.1 — proposition soumise à revue, 10/12/2026**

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
- **#41 / FINAL-05-D** : check main 94,8 % couverture new code, 24 issues, 2 Accepted, zéro hotspot/duplication ; dashboard consulté sur le SHA affiché identique mais 95,44 %, zéro issue/Accepted et 6 risques dépendances. Divergence non expliquée : réconcilier analyses, trier les alertes ; ne pas déduire une dette nulle. PR #45 est documentaire et son 0 % coverage new code n'est pas une preuve de régression.
- **ZAP 10049** : examiner trois occurrences ; vérifier les en-têtes des réponses publiques et privées avant décision ou correctif. Ne pas désactiver la règle.
- **R16** : le JWT du Listing Service vérifie issuer, pas explicitement audience ; le démonstrateur indépendant #44 ne remédie pas au prototype. Définir audience dédiée, tests rejet autre client et recette nominale avant exposition. Préserver les tests de refus et les contrôles de signature.
- **#45 / #3** : recette comparée 12/12 déclarée et logs Auth0 transmis ; archivage Keycloak, héritage Auth0 et avis Oumou sur deux risques HTTP locaux encore requis. Aucun usage en production.
- **FINAL-05-E** : Oumou valide politique, matrice et risques ; Nouhaila confirme les gates et rapports, Yvan les frontières de confiance, Roger les cibles métier, Lead Dev les corrections et la certification. Préparer preuves de soutenance et incident simulé, sans prétendre avoir effectué une recette non observée.

## 6. Comparaison et amélioration continue

GitHub Actions : scans, tests et rapports de référence. Jenkins : qualité, npm audit, SonarCloud et intégration distribuée sur démonstrateur local (socket Docker à privilèges importants, à isoler en production). GitLab : historique uniquement. Voir [comparaison CI/CD](../04-devops/comparaison-cicd.md).

Boucle : identifier les risques → corriger par PR courtes → vérifier le SHA exact → fusion après revue → vérifier main → surveiller → ouvrir un ticket avec preuve et échéance. Aucune baisse de seuil ni suppression artificielle des alertes. Les fonctions paiement, chat, modération et fraude restent des exigences cibles tant qu'elles ne sont pas démontrées. Ce bilan n'est pas une certification de production.

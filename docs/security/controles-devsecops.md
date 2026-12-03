# Contrôles de sécurité DevSecOps — GitLab CI/CD

> **Note de migration — 03/12/2026.** La revue du 02/12 est conservée comme preuve historique. Le pipeline principal est désormais [GitHub Actions](../../.github/workflows/ci.yml). L'exemple GitLab ci-dessous reste une proposition historique, à adapter et valider sur GitHub dans l'issue de sécurité [#22](https://github.com/BALLOPROTEL/Projet_collaB26/issues/22). Aucune activation des scans supplémentaires n'est présumée.

**Projet : Collector.shop | Responsable Sécurité : Oumou | DevOps : Nouhaila | Issue #5 | Version 1.0**

## 1. Objectif et état réel

Intégrer la sécurité dès le développement et avant livraison, sans dupliquer les contrôles déjà intégrés par l'équipe. GitLab CI/CD est le pipeline principal ; Jenkins est une démonstration complémentaire mentionnée par le README, hors modification de cette contribution.

Revue statique de `main` au 02/12/2026 : `.gitlab-ci.yml` déclare les stages `validate`, `quality`, `integration`, `performance`, `demo`. Le job `quality` lance déjà `npm ci`, lint, tests unitaires, build et `npm audit --audit-level=high`. Le job `integration` démarre Docker Compose, exécute la recette microservices et Playwright, avec artefacts d'échec. Le job performance utilise un objectif p95 de 1500 ms. Le job de démonstration d'échec est conditionnel. Les tests existants incluent catalogue public, USER refusé sur administration (403), ADMIN autorisé et propagation d'une annonce. Aucune réussite d'exécution n'est déduite de la seule présence de ces scripts.

## 2. Couverture et positionnement proposés

| Contrôle | Outil | Où dans le pipeline réel | État | Preuve / décision |
|---|---|---|---|---|
| Validation structure et Compose | docker compose config, jq | validate | Déclaré | Job vert |
| Qualité et tests unitaires | ESLint, npm test | quality | Déclaré | Job vert |
| SCA | npm audit --audit-level=high | quality | Déclaré | Audit haut/critique bloquant ; rapport JSON cible |
| Secrets | Gitleaks | quality ou nouveau stage avant intégration | À intégrer | Rapport expurgé ; secret réel bloquant et révocation |
| SAST | Semgrep ou SonarQube | quality / security | À intégrer | Vulnérabilités confirmées et revue des faux positifs |
| Configurations et SBOM | Trivy config et SBOM | Avant build / packaging | À intégrer | Rapport, inventaire composants |
| Images | Trivy image sur les images construites | integration, après build et avant promotion | À intégrer | Rapports par image ; critiques confirmées bloquantes |
| Tests API / droits | Recette actuelle + smoke sécurité | integration | Partiel | 401, 403, validation des données |
| DAST | OWASP ZAP baseline en environnement autorisé | integration, après démarrage et avant nettoyage | À intégrer | Rapport HTML/JSON, triage ; pas de test actif sur production |
| Performance | script test-performance.mjs | performance | Déclaré | p95 / débit ; pas un test DDoS |
| Livraison | Approbation et gate final | Après contrôles obligatoires | Cible | Aucune livraison si gate en échec |
| Monitoring | Prometheus, Grafana, Loki, Alertmanager | Exploitation (hors stage CI permanent) | Cible | Alerte démontrée et ticket |

## 3. Schéma des contrôles DevSecOps

```mermaid
flowchart TD
    P["PLAN : GitLab issue / analyse risques"] --> C["CODE : branche / MR / revue"]
    C --> V["validate : structure et Compose"]
    V --> Q["quality : lint, tests, build, npm audit"]
    Q --> S["Cible : Gitleaks + SAST + scan configuration"]
    S --> G{"Gate avant intégration"}
    G -->|Échec| F["Corriger / révoquer / relancer"]
    F --> C
    G -->|Succès| B["integration : Docker Compose build"]
    B --> T["Cible : Trivy images / SBOM"]
    T --> H["Démarrage isolé et healthchecks"]
    H --> I["Recette, Playwright, smoke sécurité"]
    I --> D["Cible : OWASP ZAP avant nettoyage"]
    D --> Z["performance : mesure p95 / débit"]
    Z --> J{"Gate final et revue"}
    J -->|Échec| F
    J -->|Succès| L["Livraison / déploiement approuvé"]
    L --> M["Supervision et incidents"]
    M --> P
    classDef target fill:#fff3d5,stroke:#b87919,color:#172033
    classDef gate fill:#dce7f5,stroke:#416ca4,color:#172033
    class S,T,D,L,M target
    class G,J gate
```

Les étapes en jaune sont des cibles ; les gates ne constituent pas une preuve de configuration effective. La performance est automatique sur les événements définis par le pipeline et manuelle dans d'autres cas : ne pas la déclarer systématiquement bloquante.

## 4. Règles de blocage et rapports

| Situation | Politique cible |
|---|---|
| npm audit high/critical | Job actuel bloquant selon le seuil npm |
| Secret réel exposé | Bloquer, révoquer/renouveler, traiter historique ; ne jamais publier le secret |
| Vulnérabilité critique confirmée ou élevée exploitable | Bloquer la livraison jusqu'à traitement ; exception élevée seulement avec décision documentée, compensations, échéance |
| Échec d'un scan obligatoire, timeout ou absence de rapport | Ne pas considérer comme succès ; diagnostiquer et relancer |
| Test d'autorisation négatif en échec | Bloquer |
| Faible/modéré ou faux positif confirmé | Ticket de suivi, preuve et date ; aucune suppression globale aveugle |

Mettre les rapports JSON/SARIF/HTML expurgés en artefacts, même en cas d'échec (durée cible 14 jours, accès restreint). Séparer rapport de scan et décision de gate. Vérifier les licences et fonctionnalités GitLab disponibles ; les rapports simples ne requièrent pas nécessairement les tableaux de bord de sécurité avancés. Ne pas utiliser `allow_failure: true` pour un contrôle déclaré obligatoire. Une phase de calibration non bloquante doit être explicitement transitoire.

## 5. Proposition d'intégration et recette

Le fichier [security-ci.example.yml](security-ci.example.yml) est un exemple de jobs autonomes à valider avec Nouhaila avant inclusion dans le pipeline réel. Il ne modifie pas `.gitlab-ci.yml`. Les jobs de secrets et SAST visent `quality` ; le scan de configuration Trivy peut y être ajouté. Les scans images/DAST doivent être raccordés au job `integration` existant, car les conteneurs Docker-in-Docker et leurs réseaux ne sont pas partagés automatiquement entre jobs. Scanner les images juste après construction et lancer ZAP avant `docker compose down`. Aucun scan actif sur la plateforme publique.

Pour la recette de sécurité, un script indépendant est fourni : `node scripts/security-smoke.mjs`, à exécuter contre la stack locale ou un environnement de test explicitement autorisé. Il n'envoie que des requêtes GET de lecture, dont des accès privés volontairement non authentifiés et avec jeton invalide, et vérifie le catalogue public. Il complète la recette existante, sans création d'annonce ni besoin de secret.

| Test | Attendu | État |
|---|---|---|
| GET /api/catalog sans jeton | 200 et tableau JSON | Script fourni, à exécuter |
| GET /api/me sans jeton | 401 | Script fourni, à exécuter |
| GET /api/me avec jeton invalide | 401 | Script fourni, à exécuter |
| GET /api/admin/stats sans jeton | 401 | Script fourni, à exécuter |
| GET /api/admin/stats avec USER | 403 | Recette existante |
| GET /api/admin/stats avec ADMIN | 200 | Recette existante |
| JWT d'une audience non autorisée | 401 | Cible ; test après configuration audience |
| Injection SQL/XSS, prix négatif | Refus ou rendu non exécutable | Tests ciblés à ajouter |
| Accès annonce d'un autre vendeur | 403/404 | À tester quand routes de modification existent |
| Restauration / arrêt d'un service | Service rétabli, alerte | Cible, environnement de test |

## 6. Sécuriser le dépôt et les runners

- Protéger `main`, utiliser MR et revue, exiger un pipeline réussi avant fusion selon les capacités du projet. Les paramètres doivent être vérifiés par un mainteneur.
- MFA, comptes nominatifs, droits minimaux, variables protégées/masquées ; aucune donnée réelle dans les fixtures.
- Runners isolés ; Docker-in-Docker actuel sans TLS dans le réseau CI de démonstration à limiter à un runner isolé, jamais exposer Docker TCP ; évaluer une méthode de build plus sûre.
- Limiter l'accès aux artefacts, aux logs, aux registries et aux variables des MR ; versions d'outils et d'images à épingler, vérifier provenance.

## 7. Collaboration avec Nouhaila

| Oumou — Sécurité | Nouhaila — DevOps | Décision commune |
|---|---|---|
| Risques, exigences et choix des contrôles | Stages, runners et accès | Compatibilité pipeline |
| Règles de blocage et triage | Jobs, artefacts et orchestration | Seuils et exceptions |
| Tests de sécurité et lecture rapports | Stack isolée, disponibilité, nettoyage | Recette reproductible |
| Revue des incidents | Monitoring et rétablissement | Preuves et suivi |

**Validation attendue dans la MR :** examiner les jobs existants, choisir SAST, valider versions et capacité runner ; tester les jobs sur une branche de test ; vérifier rapports sans données sensibles ; activer les gates progressivement ; démontrer un échec contrôlé et sa correction. Aucun accord de Nouhaila n'est présumé.

## 8. Boucle d'amélioration

PLAN : actualiser risques et critères → CODE : corriger code et secrets → BUILD : mettre à jour dépendances et images → TEST : enrichir tests et règles → DEPLOY : vérifier durcissement → MONITOR : analyser alertes et incidents → FEEDBACK : créer tickets, mesurer délai de correction et revue du registre.

Sources : [pipeline GitLab actuel](../../.gitlab-ci.yml), [pipeline cible de Nouhaila](../04-devops/pipeline-cible.md), [recette équipe](../05-prototype/TESTS-EQUIPE.md), [politique](politique-securite.md), [matrice](matrice-risques.md).

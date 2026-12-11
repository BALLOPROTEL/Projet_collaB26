# Projet collaboratif 2026 — Collector.shop

## Objectif

Collector.shop est le prototype technique d'une marketplace C2C d'objets de collection. Le projet sert de support aux livrables CESI : architecture, DevSecOps, CI/CD, tests, sécurité, orchestration et démonstrations.

## Architecture actuelle

Le prototype a d'abord été validé sous forme de backend monolithique V1, archivé dans [l'historique Git](https://github.com/BALLOPROTEL/Projet_collaB26/tree/86268b8da39affb115d6f85770de8d6001cabc67/apps/api). Il fonctionne désormais avec une **architecture microservices réelle et validée** :

- Frontend Web ;
- API Gateway ;
- Catalog Service + base dédiée ;
- Listing Service + base dédiée ;
- Notification Service ;
- RabbitMQ pour les événements ;
- Redis pour le cache du catalogue et son invalidation événementielle ;
- Keycloak pour l'identité et les rôles.
- Stack de monitoring Compose complémentaire : Prometheus, Grafana, Blackbox Exporter et cAdvisor.

Le schéma technique détaillé est dans `docs/03-architecture/architecture-technique-microservices.md`.

## Équipe

| Membre | Rôle |
|---|---|
| Seydou | Lead Dev |
| Nouhaila | DevOps |
| Yvan | Architecte |
| Oumou | Sécurité |
| Roger | Product Owner |

## État d'avancement et périmètre de livraison

Source Git de référence : [GitHub — main](https://github.com/BALLOPROTEL/Projet_collaB26/tree/main). GitLab est une archive de migration et non une deuxième source active.

| Phase | État vérifié au 11/12/2026 |
|---|---|
| FINAL-04 — Démonstrations | GitHub Actions et Jenkins nominal/échec volontaire historiques ; comparaison Keycloak/Auth0 documentée, preuves et réserves à compléter. |
| FINAL-05 — Sécurité | 13 PR fusionnées, 24/24 anomalies Sonar historiques FIXED ; revue collective et risques résiduels restent suivis. |
| FINAL-06 — Recette | #68/#69 intégrées, 11 E2E PASS ; recette humaine et validation métier restent ouvertes. |
| FINAL-07 — Consolidation | #30 intégrée par merge commit, contribution originale préservée ; retrait des composants historiques dans ce lot. |
| FINAL-08 / FINAL-09 | Support, répétition et clôture à finaliser. |

Dernière baseline certifiée avant le retrait des composants historiques : [`86268b8`](https://github.com/BALLOPROTEL/Projet_collaB26/commit/86268b8da39affb115d6f85770de8d6001cabc67), [CI 48879150064](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48879150064) SUCCESS, 11 E2E et recette distribuée PASS, p95 68,24 ms pour 300 requêtes. Le statut courant est disponible dans [Actions](https://github.com/BALLOPROTEL/Projet_collaB26/actions) et [Issues](https://github.com/BALLOPROTEL/Projet_collaB26/issues). Les preuves et leurs limites sont suivies dans [#6](https://github.com/BALLOPROTEL/Projet_collaB26/issues/6), [#22](https://github.com/BALLOPROTEL/Projet_collaB26/issues/22) et [#23](https://github.com/BALLOPROTEL/Projet_collaB26/issues/23). Les statuts ne sont pas assimilés à une autorisation de production.

Le prototype démontre le catalogue public, l'authentification, les rôles, la création d'annonces avec photo facultative, la propagation événementielle, l'administration et l'observabilité. Paiement, commission, chat, modération préalable, fraude et autres critères V1 non réalisés restent documentés dans le [backlog](docs/01-product-owner/backlog-fonctionnel.md).

## Architecture microservices

```text
Frontend
   |
API Gateway
   |----------------------|
Catalog Service       Listing Service
   |       |              |
Catalog DB  Redis      Listing DB
                          |
                       RabbitMQ
                      /        \
          Catalog Service     Notification Service

Keycloak -> authentification / rôles
```

Le principe **database per service** est appliqué : Catalog et Listing ne partagent ni tables ni accès directs aux bases.

## Démarrage rapide

Pour une **installation neuve uniquement**, générer les identifiants PostgreSQL locaux avec `bash scripts/prepare-postgres-env.sh --compose .env`. Pour les volumes déjà initialisés, conserver les mots de passe existants dans `.env` et suivre le [guide PostgreSQL](docs/security/remediation-postgres-credentials.md) ; ne pas régénérer les secrets ni supprimer les volumes.

```bash
git checkout main
git pull --ff-only
npm ci --ignore-scripts
docker compose up -d --build
docker compose ps
```

Accès principaux :
- frontend : http://localhost:5173
- API Gateway : http://localhost:3000
- Keycloak : http://localhost:8082
- RabbitMQ management : http://localhost:15674

Guide unique de démarrage, de recette et de validation pour toute l'équipe : `docs/05-prototype/TESTS-EQUIPE.md`.

Déploiement Kubernetes/Kind : `docs/04-devops/demo-kind.md` (cluster de démonstration à un nœud).

Supervision Docker Compose :

```bash
docker compose -f compose.yaml -f compose.monitoring.yaml up -d --build
```

Grafana : http://localhost:3004 ; Prometheus : http://localhost:9090. Voir [la procédure et les limites](infra/monitoring/README.md). La recette monitoring est distincte du déploiement Kind.

## CI/CD et orchestration

Choix :
- GitHub Actions (pipeline principal) ;
- Jenkins ;
- Kubernetes ;
- Kind pour la démonstration locale.

Pipeline cible :

**Commit / PR → validation → qualité, tests, couverture, audit npm et build → sécurité statique (Gitleaks, Semgrep, Trivy config) → intégration Docker (Trivy images, SBOM, API, Redis, E2E, ZAP) → performance.**

Les recettes Kind et monitoring disposent de workflows séparés ; Jenkins reste une démonstration distincte. Voir [la démonstration GitHub Actions](docs/04-devops/demo-github-actions.md).

## Règles Git

- `main` est la branche de référence protégée.
- À la clôture FINAL-09 : zéro issue et PR ouvertes, uniquement main, Kanban aligné automatiquement sur les issues (confirmation Owner), preuves et contributions conservées. Voir #6 ; pas de clôture artificielle.
- Chaque modification significative passe par une branche et une Pull Request.
- Une PR doit expliquer le besoin, les choix et les éléments testables.
- Les tests automatisés doivent être verts avant fusion.

## Définition de terminé

Une tâche est terminée lorsque :
- le livrable est présent ;
- le choix est justifié ;
- les tests associés passent ;
- la démonstration fonctionne si elle est requise ;
- les impacts sécurité / qualité sont identifiés ;
- la contribution est présentable à l'oral.

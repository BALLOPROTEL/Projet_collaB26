# Projet collaboratif 2026 — Collector.shop

## Objectif

Collector.shop est le prototype technique d'une marketplace C2C d'objets de collection. Le projet sert de support aux livrables CESI : architecture, DevSecOps, CI/CD, tests, sécurité, orchestration et démonstrations.

## Architecture actuelle

Le prototype a d'abord été validé sous forme de backend monolithique V1. Il fonctionne désormais avec une **architecture microservices réelle et validée** :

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

## État d'avancement

| Étape | Statut GitHub |
|---|---|
| [#1](https://github.com/BALLOPROTEL/Projet_collaB26/issues/1) Cadrage fonctionnel | Terminé |
| [#2](https://github.com/BALLOPROTEL/Projet_collaB26/issues/2) Qualité / DevSecOps | Terminé |
| [#3](https://github.com/BALLOPROTEL/Projet_collaB26/issues/3) Architecture macroscopique | Ouvert |
| [#7](https://github.com/BALLOPROTEL/Projet_collaB26/issues/7) Prototype V1 | Terminé |
| [#12](https://github.com/BALLOPROTEL/Projet_collaB26/issues/12) Migration microservices | Terminé |
| [#8](https://github.com/BALLOPROTEL/Projet_collaB26/issues/8) Démonstration GitHub Actions | Terminé |
| [#9](https://github.com/BALLOPROTEL/Projet_collaB26/issues/9) Jenkins | Validation restante |
| [#10](https://github.com/BALLOPROTEL/Projet_collaB26/issues/10) Tests | Terminé |
| [#11](https://github.com/BALLOPROTEL/Projet_collaB26/issues/11) Kubernetes / Kind | Terminé selon issue source |
| [#5](https://github.com/BALLOPROTEL/Projet_collaB26/issues/5) Politique sécurité | Terminé |
| [#6](https://github.com/BALLOPROTEL/Projet_collaB26/issues/6) PPT / démos / soutenance | Ouvert |
| [#18](https://github.com/BALLOPROTEL/Projet_collaB26/issues/18) UX/UI | Terminé |
| [#25](https://github.com/BALLOPROTEL/Projet_collaB26/issues/25) SonarCloud | Ouvert |

Les statuts suivent les issues migrées ; la recette finale reste distincte. Voir [la correspondance GitLab/GitHub](docs/04-devops/migration-gitlab-github.md).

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
npm ci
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

- `main` reste la branche d'intégration.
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

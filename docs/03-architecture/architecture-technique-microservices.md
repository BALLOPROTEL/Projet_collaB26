# Architecture technique microservices — Collector.shop

## Statut

Ce document complète l'architecture macroscopique fonctionnelle. Le premier schéma logique reste volontairement indépendant des technologies ; ce second schéma décrit le **prototype technique microservices réellement implémenté**.

## Vue d'ensemble

```mermaid
flowchart LR
  U[Utilisateur] --> WEB[Frontend Web]
  WEB --> KC[Keycloak]
  WEB --> GW[API Gateway]

  GW --> CAT[Catalog Service]
  GW --> LIS[Listing Service]

  CAT --> CDB[(Catalog DB)]
  CAT <-->|lecture, écriture et invalidation| REDIS[(Redis)]
  LIS --> LDB[(Listing DB)]
  LIS --> KC

  LIS -->|listing.created| MQ[RabbitMQ]
  MQ -->|listing.created| CAT
  MQ -->|listing.created| NOTIF[Notification Service]
```

## Responsabilités

### Frontend
Interface utilisateur. Il n'appelle pas directement les microservices métier : les appels API passent par l'API Gateway.

### API Gateway
Point d'entrée backend unique. Il route les demandes vers Catalog Service ou Listing Service et transmet notamment le jeton d'authentification.

### Catalog Service
Possède la représentation publique du catalogue. Il lit et écrit uniquement dans sa base `collector_catalog`. Il consomme l'événement `listing.created` pour projeter une nouvelle annonce dans le catalogue.

### Redis
Cache non autoritatif du catalogue : clé `catalog:items`, TTL 60 secondes. Le catalogue consulte Redis avant PostgreSQL (`X-Cache: HIT` ou `MISS`). Le consommateur RabbitMQ invalide la clé après projection de `listing.created`. Si Redis est indisponible, la lecture revient à PostgreSQL ; la reconnexion automatique est désactivée dans le prototype. PostgreSQL reste la source de vérité.

### Listing Service
Possède les annonces créées par les utilisateurs. Il lit et écrit uniquement dans `collector_listing`. Il valide les JWT Keycloak pour les opérations privées et publie `listing.created` après création.

### Notification Service
Consomme l'événement `listing.created` et produit une notification de démonstration. Il ne dépend pas directement de Listing Service.

### RabbitMQ
Broker de messages. Il découple Listing Service de Catalog Service et Notification Service.

### Keycloak
Fournisseur d'identité et d'autorisation. Les rôles `USER` et `ADMIN` restent utilisés.

## Propriété des données

Principe retenu : **database per service**.

| Service | Données possédées |
|---|---|
| Catalog Service | `collector_catalog` |
| Listing Service | `collector_listing` |
| Notification Service | aucune base persistante dans le prototype |
| API Gateway | aucune donnée métier |
| Redis | cache temporaire, aucune donnée métier autoritative |

Les services Catalog et Listing n'accèdent jamais directement à la base de l'autre.

## Communication

Communication synchrone :
- Frontend → API Gateway ;
- API Gateway → Catalog Service ;
- API Gateway → Listing Service ;
- Listing Service → Keycloak/JWKS pour vérifier les jetons.

Communication asynchrone :
- Listing Service → RabbitMQ : `listing.created` ;
- RabbitMQ → Catalog Service ;
- RabbitMQ → Notification Service.

## Supervision Docker Compose (stack complémentaire)

```mermaid
flowchart LR
  S[Gateway, Catalog, Listing, Notification, Keycloak, Web] <-->|sondes HTTP| BB[Blackbox Exporter]
  C[Conteneurs Docker] --> CA[cAdvisor]
  BB -->|scrape 15 s| P[(Prometheus)]
  CA -->|métriques CPU/RAM| P
  G[Grafana] -->|requêtes PromQL| P
  G --> D[Dashboard]
  G --> A[Alerte indisponibilité, 1 min]
```

La stack de supervision est décrite dans [le guide monitoring](../../infra/monitoring/README.md). Les six sondes HTTP mesurent la disponibilité et la durée de réponse ; cAdvisor fournit CPU/RAM. La configuration Grafana est provisionnée automatiquement. Les sondes HTTP ne certifient pas toutes les dépendances internes. Les notifications externes, la centralisation des logs et le monitoring natif de Redis/RabbitMQ restent des évolutions. Cette stack Compose n'est pas installée dans Kind.

## Scénario démonstratif

1. un visiteur consulte le catalogue via Gateway → Catalog Service ;
2. un utilisateur se connecte avec Keycloak ;
3. il crée une annonce via Gateway → Listing Service ;
4. Listing Service enregistre l'annonce dans sa propre base ;
5. Listing Service publie `listing.created` ;
6. Catalog Service consomme l'événement, met à jour sa projection puis invalide Redis ;
7. Notification Service consomme également l'événement ;
8. le nouveau produit devient visible dans le catalogue.

## Limites assumées du prototype

Cette architecture prouve le découpage microservices, la propriété des données, la communication synchrone/asynchrone et l'authentification distribuée. Elle ne prétend pas encore fournir tous les microservices de la plateforme finale (paiement, chat, fraude, recommandations, modération complète).


## Environnements de déploiement

- Docker Compose : 10 services applicatifs, bases et broker ; stack de monitoring facultative de 4 conteneurs supplémentaires.
- Kind : un nœud control-plane héberge les 10 deployments du namespace `collector`, NodePort pour les accès de démonstration. Voir [orchestrateur Kubernetes](../04-devops/orchestrateur-kubernetes.md).
- GitHub Actions : CI principale et recettes isolées de Kind et monitoring ; aucun déploiement continu en production revendiqué.

Limites de fiabilité : écriture SQL et publication RabbitMQ non atomiques (outbox à envisager), notifications en mémoire, reprise des connexions et délais Gateway à approfondir. Ces évolutions ne sont pas incluses dans FINAL-03.

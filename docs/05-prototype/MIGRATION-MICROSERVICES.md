# Migration V1 → microservices

## Objectif

La V1 initiale utilisait un backend unique. La migration introduit des services réellement séparés afin d'aligner le prototype avec l'architecture microservices attendue pour la démonstration.

## Avant

```text
Frontend
   |
Backend API unique
   |
PostgreSQL
   +
Keycloak
```

## Après

```text
Frontend
   |
API Gateway
   |--------------------|
Catalog Service     Listing Service
   |                    |
Catalog DB          Listing DB
                        |
                     RabbitMQ
                    /        \
          Catalog projection  Notification Service

Keycloak -> identité / rôles
```

## Critères prouvant qu'il s'agit de microservices

- processus Node.js distincts ;
- Dockerfiles distincts ;
- services déployables indépendamment ;
- bases Catalog et Listing séparées ;
- contrat HTTP via Gateway ;
- échange asynchrone via RabbitMQ ;
- aucun accès direct entre bases ;
- healthcheck propre à chaque service ;
- possibilité de scaler/déployer chaque composant séparément.

## Ancien backend

Le dossier `apps/api` correspondait à la V1 monolithique, hors workspaces et hors Compose/Kind. La migration est certifiée (recettes microservices, Kind et 11 E2E). FINAL-07 retire le code du monolithe, son workflow de recette dédié et son unique test d'initialisation dans le fichier partagé. Les tests des deux bases actives et les contrôles de sécurité du prototype sont conservés.

Le code, son lockfile, ses tests et la recette historique restent accessibles dans [la baseline certifiée 86268b8d](https://github.com/BALLOPROTEL/Projet_collaB26/tree/86268b8da39affb115d6f85770de8d6001cabc67/apps/api) et la [preuve #61](../security/remediation-legacy-npm.md). Aucun volume ni donnée d'une ancienne installation n'est supprimé ; si une migration de données est nécessaire, utiliser une procédure distincte avec sauvegarde.

# Démonstration Kubernetes / Kind — Collector.shop

## Objectif

Cette démonstration déploie le prototype microservices réel de Collector.shop dans un cluster Kubernetes local créé avec **Kind**.

Le déploiement comprend :

- Frontend Web ;
- API Gateway ;
- Catalog Service ;
- Listing Service ;
- Notification Service ;
- Keycloak ;
- RabbitMQ ;
- Redis ;
- PostgreSQL Catalog ;
- PostgreSQL Listing.

Les bases et RabbitMQ utilisent des volumes éphémères pour la démonstration locale. Ce choix simplifie le reset du cluster et ne représente pas une stratégie de persistance de production.

## Prérequis

Le poste doit disposer de :

- Docker Desktop ;
- Kind ;
- kubectl ;
- Node.js 20+ ;
- curl.

Vérification rapide :

```bash
docker version
kind version
kubectl version --client
node --version
curl --version
```

## Démarrage

Depuis la racine du dépôt :

```bash
git checkout main
git pull --ff-only origin main
bash scripts/kind-up.sh
```

Le script crée les identifiants PostgreSQL aléatoires dans un Secret au déploiement, sans les versionner. Un cluster existant n'est plus supprimé sans confirmation : `KIND_RECREATE=1 bash scripts/kind-up.sh` est réservé à un cluster de démonstration jetable après sauvegarde. Ne pas utiliser cette procédure pour migrer un cluster avec des données à conserver.

Le script :

1. arrête la stack Docker Compose si sa configuration locale est disponible ;
2. construit les images Collector.shop ;
3. crée un cluster Kind neuf ;
4. charge les images locales dans le nœud Kind ;
5. crée le namespace et le Secret PostgreSQL, puis applique les manifests avec Kustomize ;
6. attend que tous les Deployments deviennent disponibles ;
7. affiche les Pods et Services.

## Accès

| Composant | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API Gateway | http://localhost:3000 |
| Catalog Service | http://localhost:3001 |
| Listing Service | http://localhost:3002 |
| Notification Service | http://localhost:3003 |
| Keycloak | http://localhost:8082 |
| RabbitMQ Management | http://localhost:15674 |

Les ports sont conservés proches de Docker Compose afin que les recettes de l'équipe restent simples à réutiliser.

## Recette complète

```bash
bash scripts/kind-smoke.sh
```

Cette recette vérifie :

- l'état des Deployments ;
- les Pods et Services ;
- Gateway, Catalog, Listing et Notification ;
- Keycloak USER / ADMIN ;
- RabbitMQ et ses queues ;
- le frontend ;
- le flux `listing.created` ;
- la projection asynchrone dans Catalog ;
- la notification ;
- Redis : cache chaud, invalidation après `listing.created`, MISS puis HIT.

Le résultat final attendu est :

```text
KIND SMOKE TEST: PASS
```

## Commandes utiles pour la démonstration

```bash
kubectl get nodes
kubectl get pods -n collector -o wide
kubectl get services -n collector
kubectl describe deployment api-gateway -n collector
kubectl logs -n collector deployment/catalog-service --tail=50
```

Pour montrer Redis :

```bash
kubectl exec -n collector deployment/redis -- redis-cli ping
kubectl exec -n collector deployment/redis -- redis-cli keys '*'
```

Pour montrer RabbitMQ :

```bash
kubectl exec -n collector deployment/rabbitmq -- rabbitmq-diagnostics -q ping
kubectl exec -n collector deployment/rabbitmq -- rabbitmqctl list_queues name
```

## Nettoyage

```bash
bash scripts/kind-down.sh
```

Le cluster est supprimé entièrement. Les données Kubernetes de démonstration sont donc réinitialisées.

## Message à expliquer au jury

Docker Compose prouve que les microservices fonctionnent ensemble sur un poste. Kubernetes/Kind montre la couche d'orchestration : état désiré, Deployments, Services, probes de santé, découverte réseau interne et redémarrage des workloads.

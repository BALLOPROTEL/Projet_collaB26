# Environnement managé / orchestrateur — Kubernetes

**Responsable :** Nouhaila — DevOps  
**Contribution architecture :** Yvan

## Choix

Pour répondre à la consigne demandant de présenter un environnement managé et les composants d'un orchestrateur, l'équipe retient **Kubernetes** comme modèle d'orchestration.

Pour les démonstrations locales, **Kind** est proposé comme environnement léger de travail. Kind n'est pas ici une seconde technologie à comparer : il sert uniquement à exécuter localement un cluster Kubernetes de démonstration.

## Schéma logique

```mermaid
flowchart TB
    subgraph CP[Control Plane]
      API[Kubernetes API]
      ETCD[etcd]
      SCH[Scheduler]
      CM[Controller Manager]
    end

    subgraph W1[Worker Node]
      KL1[kubelet]
      KP1[kube-proxy]
      P1[Pods Collector.shop]
    end

    subgraph W2[Worker Node]
      KL2[kubelet]
      KP2[kube-proxy]
      P2[Pods services]
    end

    API --> ETCD
    API --> SCH
    API --> CM
    API --> KL1
    API --> KL2
    KL1 --> P1
    KL2 --> P2
    KP1 --> P1
    KP2 --> P2
```

## Composants à expliquer à l'oral

### Control Plane
Pilote l'état du cluster et décide où les charges doivent s'exécuter.

### API
Point de contrôle utilisé pour demander et consulter l'état des ressources.

### etcd
Conserve l'état de configuration du cluster.

### Scheduler
Choisit sur quel nœud exécuter une charge.

### Controller Manager
Compare l'état souhaité à l'état réel et déclenche les actions nécessaires pour les rapprocher.

### Worker Nodes
Machines ou nœuds qui exécutent réellement les charges applicatives.

### kubelet
Agent du nœud chargé de faire fonctionner les workloads demandés.

### kube-proxy
Participe à la connectivité réseau des services sur le nœud.

### Pods
Unités d'exécution dans lesquelles les composants du prototype seront lancés.

## Déploiement réel de Collector.shop

Le prototype est désormais déployable sur Kind avec les composants réellement implémentés :

- Frontend Web ;
- API Gateway ;
- Catalog Service ;
- Listing Service ;
- Notification Service ;
- RabbitMQ ;
- Redis ;
- Keycloak ;
- PostgreSQL Catalog ;
- PostgreSQL Listing.

Les manifests sont regroupés dans `infra/k8s/`. Les scripts `scripts/kind-up.sh`, `scripts/kind-smoke.sh` et `scripts/kind-down.sh` permettent respectivement de créer/déployer, recetter et supprimer l'environnement.

L'objectif reste pédagogique : les données utilisent des volumes éphémères dans Kind. La persistance de production, la haute disponibilité et l'autoscaling ne sont pas revendiqués dans ce prototype.

## Observabilité prévue

Le pipeline et l'environnement devront fournir au minimum :
- logs applicatifs ;
- statut de santé de l'application ;
- visibilité sur le statut des workloads ;
- éléments suffisants pour expliquer comment une supervision plus complète serait ajoutée.

## Démonstration locale

Le guide exécutable est disponible dans `docs/04-devops/demo-kind.md`.

Séquence courte :

```bash
bash scripts/kind-up.sh
bash scripts/kind-smoke.sh
bash scripts/kind-down.sh
```

La recette Kind réutilise la recette microservices commune et ajoute une validation ciblée du cache Redis.

# Monitoring — Collector.shop

## 1. Objectif

Cette infrastructure de monitoring permet de superviser
la disponibilité des services, la consommation des ressources
et les performances des sondes HTTP de Collector.shop.

Elle s'inscrit dans la démarche DevSecOps du projet.

## 2. Technologies utilisées

| Technologie | Rôle |
|---|---|
| Prometheus | Collecte et stockage des métriques |
| Grafana | Visualisation et gestion des alertes |
| Blackbox Exporter | Vérification de la disponibilité HTTP |
| cAdvisor | Collecte des métriques des conteneurs Docker |
| Docker Compose | Déploiement de la stack de monitoring |

## 3. Architecture

```mermaid
flowchart LR
    A[Services Collector.shop] --> B[Blackbox Exporter]
    C[Conteneurs Docker] --> D[cAdvisor]
    B --> E[Prometheus]
    D --> E
    E --> F[Grafana]
    F --> G[Dashboards]
    F --> H[Grafana Alerting]
```

## 4. Prérequis

- Docker
- Docker Compose V2
- Git
- Ressources CPU et RAM suffisantes

## 5. Déploiement

Depuis la racine du projet :

```bash
docker compose -f compose.yaml -f compose.monitoring.yaml up -d --build
```

Vérifier l'état des conteneurs :

```bash
docker compose -f compose.yaml -f compose.monitoring.yaml ps
```

## 6. Interfaces disponibles

| Interface | URL |
|---|---|
| Grafana | http://localhost:3004 |
| Prometheus | http://localhost:9090 |
| cAdvisor | http://localhost:8085 |

Dashboard principal :

http://localhost:3004/d/collector-monitoring

## 7. Services supervisés

- API Gateway
- Catalog Service
- Listing Service
- Notification Service
- Keycloak
- Application Web

## 8. Indicateurs supervisés

- Disponibilité HTTP des services
- Utilisation CPU des conteneurs
- Consommation mémoire RAM
- Temps de réponse des sondes HTTP
- État des alertes

Prometheus collecte les métriques toutes les 15 secondes.

## 9. Gestion des alertes

Une règle d'alerte permet de détecter l'indisponibilité
des services de Collector.shop.

Configuration :

- Nom : Collector - Service indisponible
- Groupe : collector-monitoring
- Intervalle d'évaluation : 30 secondes
- Seuil : probe_success inférieur à 1
- Durée avant déclenchement : 1 minute
- Sévérité : critical

États possibles :

- Normal : service disponible
- Pending : indisponibilité détectée
- Firing : indisponibilité persistante

## 10. Provisionnement automatique

Les sources de données, les dashboards et les règles
d'alerte sont provisionnés automatiquement au démarrage
de Grafana.

Aucune création manuelle de dashboard ou de règle
d'alerte n'est nécessaire.

## 11. Structure des fichiers

```text
infra/monitoring/
├── README.md
├── blackbox/
│   └── blackbox.yml
├── prometheus/
│   └── prometheus.yml
└── grafana/
    ├── dashboards/
    │   └── collector-monitoring.json
    └── provisioning/
        ├── alerting/
        │   └── collector-alerts.yml
        ├── dashboards/
        │   └── dashboards.yml
        └── datasources/
            └── prometheus.yml
```

Le fichier compose.monitoring.yaml se trouve à la racine
du projet.

## 12. Sécurité

- Interfaces de monitoring exposées uniquement en localhost.
- Persistance des données Prometheus et Grafana.
- Configuration montée en lecture seule.
- Aucun contact personnel intégré aux règles d'alerte.

cAdvisor utilise le mode privilégié pour accéder aux
métriques des conteneurs Docker.

Cette configuration est destinée à un environnement
local de développement et de démonstration.

Un déploiement en production nécessitera un durcissement
des permissions, des accès et de la configuration réseau.

## 13. État de validation

- [x] Déploiement local de la stack
- [x] Collecte des métriques Prometheus
- [x] Supervision des services HTTP
- [x] Collecte CPU et RAM
- [x] Provisionnement automatique du dashboard
- [x] Provisionnement automatique des alertes
- [ ] Simulation d'une panne — recette CI dédiée à exécuter
- [ ] Validation du déclenchement et du retour à la normale — recette CI dédiée à exécuter
- [ ] Configuration des notifications externes
- [ ] Validation sur un environnement vierge — runner GitHub Actions dédié

## 14. Perspectives d'évolution

- Centralisation des logs avec Loki
- Alertes sur les seuils CPU et RAM
- Intégration de notifications externes
- Industrialisation de la supervision au-delà de la recette CI dédiée
- Supervision des bases de données
- Supervision de RabbitMQ et Redis
- Adaptation à un environnement Kubernetes

## 15. Recette automatisée FINAL-03

Le workflow `.github/workflows/monitoring-recipe.yml` démarre une stack Compose neuve sur un runner isolé. Il vérifie les six sondes HTTP (dont `web:8080`), le dashboard provisionné, les métriques CPU et RAM cAdvisor, et la règle Grafana réelle. Il arrête uniquement Catalog Service sur ce runner, attend `probe_success=0` puis une instance d'alerte firing pour ce service, redémarre le service et exige le retour des six sondes à UP et de la règle à l'état normal. Les réponses d'API et journaux sont conservés dans l'artifact `monitoring-recipe-evidence` même en cas d'échec. Le nettoyage est limité au runner jetable. Aucun arrêt de service sur un environnement partagé ou de production.

La configuration locale Grafana conserve son identifiant de démonstration ; définir `MONITORING_GRAFANA_ADMIN_PASSWORD` avant le premier démarrage pour remplacer le mot de passe initial. La CI génère un mot de passe éphémère, non committé. Les interfaces restent accessibles uniquement sur localhost.

L'alerte est une alerte Grafana, pas une notification externe. Les sondes vérifient le code HTTP 200 : elles ne suffisent pas à détecter toutes les dégradations de Redis ou RabbitMQ. Les métriques CPU/RAM proviennent de cAdvisor ; la latence des sondes n'est pas une mesure de latence métier. Les images `latest` et les privilèges cAdvisor sont des limites du prototype local. Le monitoring n'est pas déployé dans Kind.

La validation finale doit être renseignée dans l'issue #21 après exécution réelle sur le SHA concerné ; la présence du workflow ne constitue pas un résultat PASS.


## Revue sécurité de la recette SonarCloud — 10/12/2026

La recette de panne est exclusivement exécutée sur un runner GitHub Actions isolé. Les chaînes d'URL des cibles Docker sont aussi les labels `instance` attendus de Prometheus : elles ne constituent pas des requêtes HTTP du script vers ces hôtes. Les requêtes réelles du script sont limitées aux trois origines loopback (`127.0.0.1`, ports 9090, 3004, 3000), sans identifiants dans l'URL ni redirections. Le credential Grafana est éphémère. Le contrôle d'accès local est maintenu et le binaire Docker appelé par chemin absolu avec un PATH fixe. Les tris des cibles emploient le même comparateur explicite.

Le transport HTTP interne au réseau Compose de démonstration demeure intentionnel : les services n'exposent pas de TLS dans cette stack pédagogique. Le passage à TLS et à une PKI est une exigence de déploiement partagé/production, pas une substitution de chaînes pour rendre SonarCloud vert. Les alertes HTTP restantes doivent être examinées individuellement avec le responsable sécurité ; aucune suppression de règle ni exclusion de scan n'est introduite par cette PR. La validation des neuf étapes du monitoring reste obligatoire après ces changements.


### Tests de la recette et couverture LCOV

`npm run test:ci` exécute également `scripts/test-monitoring.test.mjs`. La recette est importable sans effet de bord et reçoit ses dépendances I/O pour les tests déterministes (réponses HTTP simulées, horloge, commandes Docker et preuves). Les scénarios contrôlent le parcours complet, les erreurs, les gardes d'isolement, les sondes invalides, la règle et le redémarrage de secours. La couverture est produite par c8 dans le même LCOV que les tests applicatifs. Ces tests ne remplacent pas le workflow monitoring sur Docker réel. Aucun fichier de production n'est exclu de la couverture pour satisfaire le gate.

# Politique de sécurité — Collector.shop

**Responsable : Oumou — Sécurité | Issue : #22 | Version : 1.2 | Statut : actualisation soumise à revue d'Oumou et de l'équipe**

## 1. Objectif et périmètre

Collector.shop est une marketplace C2C d'objets de collection. La politique protège les utilisateurs, les annonces, les données, les services et la chaîne de livraison. Elle s'applique au prototype microservices et aux fonctionnalités métier cibles. Elle repose sur la confidentialité, l'intégrité, la disponibilité, la traçabilité, le moindre privilège et la défense en profondeur.

**État de référence :** `main@02f2f56da2d81d76f44af2cc8c1892ae505e49a3` (10/12/2026), CI [48634541859](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48634541859) réussie. La revue initiale du 02/12 reste historique dans Git. Le [bilan DevSecOps](controles-devsecops.md) distingue les preuves d'exécution, la lecture statique et les exigences cibles. Cette politique s'applique au prototype pédagogique isolé ; aucune autorisation de mise en production ni validation d'Oumou n'est présumée.

## 2. Axes de sécurité

| Axe | Exigence | Preuve attendue |
|---|---|---|
| Confidentialité | TLS hors environnement local, accès restreints, chiffrement des données sensibles | Configuration TLS, revue des accès |
| Intégrité | Validation des entrées, requêtes paramétrées, autorisations côté serveur | Tests API négatifs |
| Disponibilité | Healthchecks, alertes, sauvegardes testées, limitation de débit | Tests de panne et restauration |
| Identités | Keycloak, MFA administrateur, RBAC, gestion des sessions | Tests USER/ADMIN, revue du realm |
| Traçabilité | Journaux corrélés, sans secrets ni données bancaires | Extrait de logs expurgé |
| Conformité | Minimisation, conservation limitée, droits des personnes | Registre des traitements et règles de conservation |
| DevSecOps | Analyse des dépendances, secrets, code, images et tests dynamiques | Rapports CI et tickets de remédiation |

## 3. Inventaire du parc applicatif

| ID | Actif / technologie | Données ou fonction | Criticité | Référent proposé | État / contrôle cible |
|---|---|---|---|---|---|
| A01 | Frontend Web (Vite / Keycloak JS) | Catalogue, session | Élevée | Seydou | Encodage HTML observé ; CSP et TLS à vérifier |
| A02 | API Gateway (Node/Express) | Routage, jetons | Critique | Seydou | CORS configuré, transfert du JWT et ID de corrélation ; limitation débit et délais cibles |
| A03 | Keycloak, realm collector | Comptes, rôles | Critique | Oumou / Nouhaila | USER/ADMIN, PKCE S256 ; mode développement, MFA cible |
| A04 | Catalog Service | Projection publique du catalogue | Élevée | Seydou | Base dédiée ; validation des événements et disponibilité |
| A05 | Listing Service | Annonces, identité vendeur | Critique | Seydou | JWT/JWKS, requêtes paramétrées et rôle ADMIN observés ; audience JWT non explicitement vérifiée (R16) |
| A06 | Notification Service | Notifications de démonstration | Élevée | Seydou | Consommateur RabbitMQ ; limiter données et logs |
| A07 | Catalog DB, PostgreSQL 16 Alpine | Catalogue | Élevée | Nouhaila | Comptes dédiés, sauvegardes, ports privés cibles |
| A08 | Listing DB, PostgreSQL 16 Alpine | Annonces | Critique | Nouhaila | Base séparée ; sauvegardes et accès restreints |
| A09 | RabbitMQ 4 management Alpine | Événements listing.created | Critique | Nouhaila | ACL par service, TLS, limitation de l'administration |
| A10 | Redis 7 Alpine | Cache catalogue | Élevée | Nouhaila | Connexion interne ; ACL, TTL et isolation à valider |
| A11 | Docker Compose | Exécution locale, volumes | Critique | Nouhaila | Healthchecks présents ; durcissement et scan images |
| A12 | GitHub Actions / runners ; Jenkins local | Code, builds, secrets CI | Critique | Nouhaila | Scans GitHub Actions exécutés ; main protégé ; isolation Jenkins et droits à revoir |
| A13 | Kubernetes / Kind | Orchestration cible | Critique | Yvan / Nouhaila | À démontrer ; RBAC, NetworkPolicy si CNI compatible, pods non privilégiés |
| A14 | Monolithe historique apps/api (archive Git) | Code et dépendances historiques | Modérée | Seydou | Retiré de l'arbre actif en FINAL-07 ; historique et preuves #61 conservés. Ne pas redéployer. |
| A15 | Paiement, chat, modération, fraude | Transactions et échanges privés | Critique | Roger / Seydou | Fonctionnalités cibles, non démontrées dans le prototype actuel |

Les tags d'images ci-dessus proviennent de `compose.yaml` ; versions exactes des dépendances à relever depuis les lockfiles, digest des images et SBOM. Ajouter pour chaque actif : environnement, version/digest, propriétaire, exposition, dépendances, données, date de revue et statut. Mise à jour à chaque PR modifiant l'architecture et revue mensuelle proposée.

## 4. Architecture et frontières de confiance

Schéma de l'existant enrichi de protections cibles (TLS, ACL et supervision ne sont pas déclarés déployés).

```mermaid
flowchart TD
    U["Utilisateur"] -->|"HTTPS cible"| W["Frontend Web"]
    W -->|"OIDC / PKCE"| K["Keycloak - USER / ADMIN"]
    W -->|"Bearer JWT"| G["API Gateway - filtrage cible"]
    subgraph S["Réseau applicatif privé cible"]
      G --> C["Catalog Service"]
      G --> L["Listing Service"]
      L -->|"JWKS / JWT"| K
      C --> CD[("Catalog DB")]
      C --> RD[("Redis cache")]
      L --> LD[("Listing DB")]
      L -->|"listing.created"| R["RabbitMQ - ACL / TLS cibles"]
      R --> C
      R --> N["Notification Service"]
    end
    G -. "Logs et métriques" .-> M["Supervision cible"]
    L -.-> M
    C -.-> M
    N -.-> M
    K -.-> M
    R -.-> M
    RD -.-> M
```

Le Gateway transmet le jeton ; la vérification effective du JWT pour les opérations privées se trouve dans Listing Service. Ne pas considérer le Gateway comme un mécanisme d'autorisation suffisant. Les bases restent séparées (database per service). Les ports de démonstration ne doivent pas être exposés publiquement.

## 5. Sécurité applicative et infrastructure

- **Identités :** vérifier signature, émetteur, expiration et audience du jeton ; l'audience n'est pas explicitement contrôlée dans `services/listing-service/src/auth.js`. Configurer une audience dédiée et tester les jetons d'autres clients. MFA obligatoire pour administrateurs en cible. Désactiver les direct grants hors démonstration, limiter les redirections, les tentatives de connexion et la durée des sessions.
- **API :** garder le catalogue public, authentifier la création d'annonce et contrôler ADMIN côté serveur. Les mises à jour/suppressions futures doivent vérifier le propriétaire par identifiant stable (`sub`) ; ne pas accepter le vendeur fourni par le client. Valider taille, types, prix en centimes et bornes ; conserver requêtes paramétrées, encodage des sorties, CSP et limitation de débit. CORS n'est pas une autorisation.
- **Messages :** isoler RabbitMQ, utiliser comptes/ACL distincts, vérifier le schéma des événements, prévoir identifiant d'événement, traitement idempotent et reprise après échec (outbox à étudier). Limiter l'exposition des données dans les notifications et le cache.
- **Infrastructure :** remplacer les identifiants de démonstration par des secrets distincts par environnement ; Keycloak en mode production avec TLS, pas `start-dev`. Restreindre les ports DB et administration, isoler les runners et Docker-in-Docker ; pas de privilèges inutiles, images versionnées, volumes sauvegardés. Les secrets ne doivent jamais être publiés dans Git, logs ou artefacts.

## 6. Enjeux métier

| Domaine | Exigence de sécurité | Critère d'acceptation cible |
|---|---|---|
| Comptes | Catalogue public ; achat/vente authentifiés ; MFA ADMIN, rôles et sessions | Visiteur refusé sur API privée (401), USER refusé sur ADMIN (403), révocation contrôlée |
| Paiements | Prestataire agréé adapté à la marketplace, paiement via la plateforme uniquement ; aucune carte stockée ; montant, commission de 5 %, devise, commande et statut calculés/vérifiés serveur ; notifications signées et idempotentes ; exigences PCI DSS applicables | Paiement altéré ou webhook invalide refusé ; double notification sans double débit |
| Données personnelles | Finalité, base légale, minimisation, durée de conservation, droits et accès limités ; données de test fictives | Registre, demandes d'accès/effacement testées, journaux expurgés |
| Chat | Participants autorisés, TLS, anti-spam, blocage/signalement ; limitation du partage de coordonnées personnelles (email/téléphone) sans exposer les conversations aux non-autorisés | Un tiers ne lit pas le chat ; message contenant des coordonnées signalé selon règle validée |
| Modération | Contrôle d'annonce avant publication (cadrage PO) ; rôle dédié, historique des décisions, procédure de recours | Une annonce en attente n'est pas visible publiquement ; seuls les modérateurs agissent |
| Fraude | Historiser variations de prix, événements vers back-office fraude ; détecter duplications, transactions anormales et contrefaçons ; décision humaine et confidentialité | Cas de test sur changement de prix suspect ; alerte analysée, pas de sanction automatique irréversible |

Le prototype publie actuellement les annonces après création via l'événement ; le contrôle préalable à la publication est un écart métier à traiter, pas une fonctionnalité déjà sécurisée. Paiement, chat, fraude et modération complète restent des exigences cibles.

## 7. Supervision des applications et infrastructures

Les healthchecks Docker et endpoints `/health` existants sont une première base. Le Gateway agrège Catalog et Listing ; compléter la visibilité sur Notification, RabbitMQ, Redis et Keycloak. Stack de démonstration documentée : Prometheus, Grafana, Blackbox Exporter, cAdvisor, Grafana Alerting (voir [monitoring](../../infra/monitoring/README.md)). La collecte et l'alerte de disponibilité sont distinctes d'une supervision de sécurité complète. Loki, collecte centralisée des événements de sécurité et notifications externes restent des cibles ; leur exécution n'est pas certifiée ici.

| Source | Indicateur | Seuil initial proposé | Réponse |
|---|---|---|---|
| Keycloak | Échecs de connexion | 5 par compte en 5 min | Vérifier le contexte, limiter les tentatives |
| Gateway | HTTP 5xx, 401/403/429 | 5xx >5 % sur 5 min ; hausse anormale des autres | Examiner dépendances et abus |
| Services | Disponibilité, p95 | 1 min indisponible ; p95 >1,5 s sur 5 min (aligné avec objectif de test) | Diagnostic, rétablissement |
| RabbitMQ | Messages en attente, consommateur absent | Hausse persistante 5 min | Vérifier consommateurs et capacité |
| Redis | Disponibilité, erreurs, cache hit rate | Erreurs persistantes 5 min | Vérifier cache, dégradation contrôlée |
| PostgreSQL | Connexions, disque | Disque >85 % | Capacité, sauvegardes |
| Docker / Kind | CPU, mémoire, redémarrages | CPU >90 % / mémoire >85 % sur 5 min | Examiner charge et ressources |
| GitHub Actions | Scan obligatoire en échec | Immédiat | Ticket et blocage de livraison |

Les seuils sont des hypothèses à calibrer. Propager un ID de corrélation fiable, journaliser horodatage, service, action, résultat et identifiant pseudonymisé si nécessaire. Restreindre l'accès, définir la durée de conservation, ne jamais journaliser jetons, mots de passe, données bancaires ou contenu privé inutile.

```mermaid
flowchart LR
    A["Applications et infrastructure"] --> P["Prometheus"]
    B["Logs / événements Keycloak"] --> C["Collecteur de logs"]
    C --> L["Loki"]
    P --> G["Grafana"]
    L --> G
    P --> AM["Alertmanager"]
    G --> E["Équipe Sécurité / DevOps"]
    AM --> E
    E --> I["Ticket incident / remédiation"]
```

## 8. Gestion des incidents

| Phase | Action | Responsable proposé |
|---|---|---|
| Détection | Alerte, signalement, ouvrir ticket interne | Oumou |
| Qualification | Sévérité, périmètre, données touchées, horodatage | Oumou / Yvan |
| Confinement | Isoler, révoquer sessions/secrets, préserver preuves | Nouhaila / Oumou |
| Éradication | Corriger cause, reconstruire artefacts sûrs | Seydou / Nouhaila |
| Rétablissement | Restaurer, rejouer tests et vérifier intégrité | Nouhaila / Seydou |
| Retour d'expérience | Chronologie, cause, actions et registre de risques | Oumou / équipe |

```mermaid
flowchart TD
    D["Détection"] --> Q["Qualification"]
    Q --> X{"Incident confirmé ?"}
    X -->|Non| F["Documenter et clôturer"]
    X -->|Oui| C["Confinement et preuves"]
    C --> E["Éradication / correction"]
    E --> R["Rétablissement vérifié"]
    R --> A["Retour d'expérience"]
    A --> M["Mettre à jour risques et contrôles"]
```

Priorités proposées : P1 critique (immédiat), P2 élevé (4 h), P3 modéré (24 h), P4 faible (72 h), délais de prise en charge à valider. En P1, informer l'équipe et le PO ; ne pas publier de détails sensibles sur le dépôt public. En cas de violation de données personnelles, informer le responsable de traitement, évaluer le risque et, si notification obligatoire, notifier l'autorité compétente dans les 72 h après prise de connaissance dans la mesure du possible ; informer les personnes si risque élevé et conditions applicables. Conserver un registre de toutes les violations.

**Exemple :** compte compromis → suspendre le compte, révoquer sessions/jetons, préserver logs, analyser annonces et opérations, réinitialiser accès, vérifier puis rétablir. Renseigner un ticket avec ID, dates, source, actifs, gravité, preuves, actions, responsable et clôture.

## 9. Amélioration continue et gouvernance

```mermaid
flowchart LR
    P["PLAN : risques et exigences"] --> D["DO : contrôles et tests"]
    D --> C["CHECK : rapports et alertes"]
    C --> A["ACT : corrections et REX"]
    A --> P
```

| Indicateur | Objectif proposé | Cadence |
|---|---|---|
| Vulnérabilités critiques non traitées | 0 à la livraison | Chaque pipeline |
| Secrets réels exposés non révoqués | 0 | Chaque PR |
| Couverture des scans obligatoires | 100 % des pipelines concernés | Chaque sprint |
| Actifs renseignés / inventoriés | 100 % | Mensuel et changement |
| Temps de détection / correction | Mesurer puis réduire | Après incident / sprint |
| Tests de restauration | Réussite selon plan validé | Avant livraison, puis périodique |

Oumou pilote exigences, registre et analyse des résultats ; Nouhaila intègre CI, infrastructure et monitoring ; Seydou corrige et teste ; Yvan valide les frontières de confiance ; Roger arbitre risques métier et communication. Toute exception est motivée, approuvée, limitée dans le temps, compensée et réexaminée. L'équipe valide les cotations et seuils ; aucune exception ne permet de conserver un secret réellement compromis.

## 10. Documents et références

- [Matrice des risques](matrice-risques.md)
- [Contrôles DevSecOps GitHub Actions](controles-devsecops.md)
- [Architecture microservices](../03-architecture/architecture-technique-microservices.md)
- [Cadrage fonctionnel](../01-product-owner/cadrage-collector-shop.md)
- [Pipeline cible DevOps](../04-devops/pipeline-cible.md)
- Référentiels de travail : [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [CNIL](https://www.cnil.fr/), [ANSSI](https://cyber.gouv.fr/), [GitHub Actions](https://docs.github.com/actions).

**Validation :** revue Oumou/Nouhaila/Yvan/Roger et Lead Dev à consigner. Les exigences de production restent des cibles ; pas de mise en production autorisée.

## 11. Décisions et risques résiduels — FINAL-05-B

- GitHub Actions est le pipeline de référence ; Jenkins local est le démonstrateur comparatif (preuves #3/#4 au SHA historique e6d7284), GitLab CI est une archive. Keycloak demeure l'IdP unique du prototype ; Auth0 est limité au démonstrateur séparé, dont les six résultats Keycloak déclarés et six résultats Auth0 transmis sont documentés dans #45 (archivage Keycloak, héritage Auth0 et validation sécurité encore attendus).
- Ne pas confondre le contrôle d'audience du démonstrateur avec le prototype : `services/listing-service/src/auth.js` appelle `jwtVerify(token, jwks, { issuer })` sans option audience explicite. R16 reste ouvert sur main. #48 propose une audience dédiée et des tests JWT négatifs à signatures de fixture ; CI, Kind et monitoring verts. Le rejet d'un vrai jeton Keycloak d'audience incorrecte et la configuration du realm existant restent à vérifier.
- Les deux CVE Keycloak (CVE-2026-91403 et CVE-2026-102554) ont des exceptions Trivy jusqu'au 31/01/2027. Leur portée actuelle est globale à toutes les images scannées ; #37 propose la limitation à Keycloak et un rapport non filtré. Leur correction effective et l'accord de l'équipe restent à vérifier. Les deux risques HTTP Sonar (#41) sont indépendants, limités au démonstrateur loopback à comptes fictifs, avec arrêt après usage et validation Oumou attendue. Aucune nouvelle exception accordée ici.
- ZAP baseline local : alerte informative 10049, trois occurrences sur /, /robots.txt et /sitemap.xml ; aucune fuite de réponse privée reproduite. #50 ajoute no-store privé, conserve le cache photo public ; combinaison #58/#62 à vérifier. Le scan passif et les tests existants ne certifient ni l'absence de vulnérabilité ni les fonctions métier cibles. Le registre conserve les risques sans réduire arbitrairement leurs scores.
- En cas d'incident : signalement interne sans données sensibles, qualification par Oumou, confinement coordonné avec Nouhaila, correction et tests par Lead Dev, décision de reprise et retour d'expérience. Ne pas utiliser les comptes de démonstration hors environnement isolé.

La livraison pédagogique exige les contrôles CI attendus verts, preuves datées et risques résiduels documentés ; l'exposition à des données réelles reste interdite tant que les risques critiques concernés ne sont pas traités et les protections cibles validées.

## 12. Point de consolidation — 11/12/2026

Sur main 02f2f56d, l'inventaire SonarCloud global compte 24 issues ouvertes (6 BLOCKER, 18 MAJOR), avec new_violations=0. Les correctifs couvrant ces 24 clés ont passé leurs CI individuelles (#56, #58, #60, #62, #64, #66, #67) ; aucune clôture sur main n'est encore confirmée. #53 propose un audit npm à zéro et des overrides de couverture temporaires hors plages amont, testés sur Node 20.20.2/npm 10.8.2 ; réexaminer lors des mises à jour amont. L'API historique reste hors prototype. Les anciennes valeurs PostgreSQL figurent encore dans l'historique ; prévoir migration/rotation avec sauvegarde, sans effacer les volumes. Les exceptions Keycloak et les deux dérogations HTTP locales restent distinctes, à revoir avec leurs responsables et échéances. Voir les [preuves de consolidation](controles-devsecops.md#7-point-de-consolidation--11122026).

La validation technique des branches ne vaut ni validation collective, ni fusion, ni certification de production. Respecter les règles de protection et l'accord du Lead Dev ; ne pas déclencher de demande automatique de revue individuelle pour documenter cet état. La recette Jenkins réelle, la migration PostgreSQL et la vérification des risques résiduels restent à effectuer avant clôture de #22.

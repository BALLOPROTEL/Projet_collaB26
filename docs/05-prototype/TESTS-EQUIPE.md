# TESTS ÉQUIPE — Collector.shop

Ce document est désormais **l'unique guide de démarrage, de recette et de validation** du prototype Collector.shop pour toute l'équipe.

Objectif : permettre à chaque membre de cloner le projet sur son PC, lancer la même architecture microservices, exécuter la même recette et partager un résultat PASS / FAIL comparable.

---

## 1. Architecture réellement testée

```text
Frontend
   |
API Gateway
   |----------------------|
Catalog Service       Listing Service
   |                      |
Catalog DB            Listing DB
                          |
                       RabbitMQ
                      /        \
          Catalog Service     Notification Service

Keycloak -> authentification / rôles USER et ADMIN
```

Le scénario collectif à valider est :

```text
Création d'annonce
      |
      v
API Gateway
      |
      v
Listing Service
      |
      +----> Listing DB
      |
      +----> événement listing.created
                   |
                   v
                RabbitMQ
               /        \
              v          v
      Catalog Service   Notification Service
              |
              v
         Catalog DB
```

Le frontend consulte ensuite le catalogue via l'API Gateway et la nouvelle annonce devient visible après propagation de l'événement.

---

## 2. Prérequis sur chaque PC

Installer :

- Git ;
- Docker Engine + Docker Compose, ou Docker Desktop ;
- Node.js compatible avec l'outillage de couverture : 20.19+ sur la branche 20, 22.12+ sur la branche 22, ou 23+ (préférer une version LTS maintenue) ;
- npm ;
- curl ;
- Bash.

Sous Windows, utiliser de préférence **WSL** ou **Git Bash** pour les commandes de ce guide.

Vérifications :

```bash
git --version
docker --version
docker compose version
node --version
npm --version
curl --version
```

Node.js doit être en version 20 ou supérieure.

---

## 3. Cloner ou mettre à jour le projet

### Première installation

```bash
git clone https://github.com/BALLOPROTEL/Projet_collaB26.git
cd Projet_collaB26
npm install
```

### Projet déjà présent

```bash
cd Projet_collaB26
git checkout main
git pull --ff-only
npm install
```

Vérifier la version testée :

```bash
git rev-parse --short HEAD
```

Tous les membres doivent idéalement tester le **même commit de `main`**.

---

## 4. Premier démarrage propre

Pour une installation **neuve, sans volumes PostgreSQL existants**, générer les identifiants locaux une seule fois :

```bash
bash scripts/prepare-postgres-env.sh --compose .env
docker compose up -d --build
docker compose ps
```

Si `.env` existe déjà ou si les volumes sont initialisés, conserver les paramètres et les mots de passe existants. Voir le [guide PostgreSQL](../security/remediation-postgres-credentials.md). Ne jamais utiliser `docker compose down -v` pour appliquer cette évolution.

Pour un démarrage normal :

```bash
docker compose up -d --build
```

---

## 5. Conteneurs attendus

`docker compose ps` doit montrer les composants suivants :

| Conteneur | Rôle |
|---|---|
| `collector-web` | Frontend |
| `collector-api-gateway` | Point d'entrée API |
| `collector-catalog-service` | Catalogue public |
| `collector-listing-service` | Gestion des annonces |
| `collector-notification-service` | Consommation des notifications |
| `collector-rabbitmq` | Broker de messages |
| `collector-keycloak` | Identité / authentification / rôles |
| `collector-catalog-db` | Base dédiée Catalog |
| `collector-listing-db` | Base dédiée Listing |

Les services disposant d'un healthcheck doivent devenir `healthy`.

---

## 6. Accès locaux

| Composant | Adresse |
|---|---|
| Frontend | http://localhost:5173 |
| API Gateway | http://localhost:3000 |
| Catalog Service | http://localhost:3001 |
| Listing Service | http://localhost:3002 |
| Notification Service | http://localhost:3003 |
| Keycloak | http://localhost:8082 |
| Console Keycloak | http://localhost:8082/admin/ |
| RabbitMQ Management | http://localhost:15674 |
| Catalog PostgreSQL | localhost:5434 |
| Listing PostgreSQL | localhost:5435 |

### Comptes applicatifs

USER :

```text
user1
User123!
```

ADMIN :

```text
admin1
Admin123!
```

Console Keycloak :

```text
admin
Admin123!
```

RabbitMQ :

```text
collector
collector_rabbit
```

Ces identifiants sont exclusivement destinés à l'environnement pédagogique local.

---

## 7. Vérifier que la stack est prête

Attendre le Gateway :

```bash
until curl -fsS http://localhost:3000/api/health | grep -q '"status":"ok"'; do
  echo "J'attends les microservices..."
  sleep 2
done

echo "Stack microservices OK"
```

Puis vérifier les quatre services :

```bash
curl -fsS http://localhost:3000/api/health
echo
curl -fsS http://localhost:3001/health
echo
curl -fsS http://localhost:3002/health
echo
curl -fsS http://localhost:3003/health
echo
```

Résultats attendus :

- Gateway : `status: ok` ;
- Catalog : DB `up`, RabbitMQ `up` ;
- Listing : DB `up`, RabbitMQ `up` ;
- Notification : RabbitMQ `up`.

---

## 8. Recette microservices automatisée — test obligatoire

Une fois la stack démarrée, chaque membre exécute :

```bash
bash scripts/test-microservices.sh
```

Cette commande réalise automatiquement la recette complète :

1. vérifie Gateway, Catalog, Listing, Notification, Keycloak et Frontend ;
2. vérifie le catalogue public ;
3. récupère un token USER dans Keycloak ;
4. vérifie que USER accède à `/api/me` ;
5. vérifie que USER reçoit `403` sur l'administration ;
6. crée une annonce via l'API Gateway ;
7. vérifie que l'annonce existe dans Listing Service ;
8. vérifie les queues RabbitMQ ;
9. attend la projection de l'annonce dans Catalog Service ;
10. vérifie la consommation de l'événement par Notification Service ;
11. récupère un token ADMIN ;
12. vérifie que ADMIN accède à l'administration ;
13. vérifie que le frontend répond.

Résultat final attendu :

```text
RECETTE MICROSERVICES: PASS
```

Le script affiche également le titre de l'annonce générée automatiquement.

---

## 9. Comprendre la recette : création → RabbitMQ → Catalog → Notification

La recette automatique valide précisément ce flux.

### Étape A — création de l'annonce

L'utilisateur `user1` s'authentifie auprès de Keycloak puis appelle :

```text
POST /api/listings
```

L'appel passe par :

```text
Frontend / client
      |
API Gateway
      |
Listing Service
```

Listing Service stocke l'annonce dans sa propre base `collector_listing`.

### Étape B — publication RabbitMQ

Après création, Listing Service publie :

```text
exchange : collector.events
routing key : listing.created
```

Les queues attendues sont :

```text
catalog.listing-created
notification.listing-created
```

Elles peuvent être observées dans :

```text
http://localhost:15674
```

### Étape C — Catalog Service

Catalog Service consomme `listing.created` et écrit une projection dans sa propre base `collector_catalog`.

Le test vérifie ensuite que le titre créé apparaît dans :

```text
GET /api/catalog
```

### Étape D — Notification Service

Notification Service consomme indépendamment le même événement.

Vérification manuelle :

```bash
curl -fsS http://localhost:3003/notifications/recent
```

Le titre de l'annonce créée pendant la recette doit apparaître.

---

## 10. Vérifier les deux bases indépendantes

Catalog :

```bash
docker exec collector-catalog-db \
  psql -U collector_catalog -d collector_catalog \
  -c "SELECT current_database(), current_user;"
```

Listing :

```bash
docker exec collector-listing-db \
  psql -U collector_listing -d collector_listing \
  -c "SELECT current_database(), current_user;"
```

Résultat attendu :

```text
collector_catalog | collector_catalog
collector_listing | collector_listing
```

Cela permet de montrer au jury que Catalog et Listing ne partagent pas une table métier unique.

---

## 11. Recette visuelle dans le navigateur

Ouvrir :

```text
http://localhost:5173
```

Tester comme visiteur :

- le catalogue doit être visible sans connexion ;
- les objets de démonstration doivent apparaître.

Tester comme USER :

```text
user1 / User123!
```

Puis :

- vérifier l'espace utilisateur ;
- créer une annonce ;
- attendre le message confirmant la projection via RabbitMQ ;
- actualiser le catalogue ;
- vérifier que l'annonce apparaît.

Tester comme ADMIN :

```text
admin1 / Admin123!
```

Puis :

- ouvrir le bloc administration ;
- lancer le test d'accès admin ;
- vérifier que l'accès est accepté.

---

## 12. Tests techniques supplémentaires

### Qualité, tests unitaires et build

```bash
npm run lint
npm test
npm run build
npm audit --audit-level=high
```

Résultat attendu : toutes les commandes passent.

### Test E2E navigateur avec Playwright

Le navigateur de test doit être installé une première fois :

```bash
npx playwright install chromium
```

Avec la stack Docker déjà démarrée :

```bash
npm run test:e2e
```

Le scénario E2E vérifie :
- catalogue public ;
- authentification Keycloak USER ;
- création d'une annonce depuis l'interface ;
- propagation RabbitMQ jusqu'au catalogue ;
- authentification ADMIN ;
- accès à l'administration.

### Test de performance simple

Avec la stack démarrée :

```bash
npm run test:perf
```

Valeurs par défaut :
- 30 requêtes de warm-up ;
- 300 requêtes mesurées ;
- concurrence 20 ;
- p95 attendu <= 1500 ms ;
- débit minimum attendu >= 5 requêtes/s.

Le seuil de 1500 ms est un **seuil pédagogique local** pour Docker Desktop / WSL et non un SLA de production.

Les seuils peuvent être ajustés sans modifier le code :

```bash
PERF_WARMUP_REQUESTS=50 \
PERF_REQUESTS=500 \
PERF_CONCURRENCY=25 \
PERF_P95_MS=1500 \
npm run test:perf
```

Ce test de performance reste volontairement séparé du pipeline CI principal pour éviter les résultats instables liés aux performances variables des runners.

---

## 13. Tests par rôle

### Seydou — Lead Dev

Valider :

- cohérence globale de la stack ;
- Gateway et frontières des services ;
- flux Listing → RabbitMQ → Catalog / Notification ;
- USER / ADMIN ;
- tests, build et absence de régression.

### Nouhaila — DevOps

Valider :

- Docker Compose ;
- healthchecks ;
- images des microservices ;
- RabbitMQ ;
- GitHub Actions ;
- préparation Jenkins ;
- préparation Kubernetes / Kind.

Le job GitHub Actions à observer est :

```text
Microservices, Redis & Playwright
```

### Yvan — Architecte

Valider :

- Frontend → API Gateway ;
- Gateway → services métier ;
- Catalog et Listing séparés ;
- bases séparées ;
- communication événementielle RabbitMQ ;
- absence d'accès direct d'un service à la base de l'autre ;
- conformité avec `docs/03-architecture/architecture-technique-microservices.md`.

### Oumou — Sécurité

Valider :

- route privée sans token → `401` ;
- USER → espace utilisateur autorisé ;
- USER → administration → `403` ;
- ADMIN → administration → `200` ;
- rôles Keycloak ;
- audit des dépendances ;
- aucune vraie donnée personnelle ou bancaire dans les jeux de test.

Commande :

```bash
npm audit --audit-level=high
```

### Roger — Product Owner

Valider :

- catalogue public ;
- connexion utilisateur ;
- création d'annonce ;
- apparition de l'annonce dans le catalogue ;
- distinction USER / ADMIN ;
- compréhension du parcours par un utilisateur non technique.

Le prototype ne couvre pas encore complètement paiement, chat, fraude, recommandations avancées ou modération complète : ces sujets restent dans le cadrage et l'architecture cible.

---

## 14. Compte rendu obligatoire de chaque membre

Chaque membre partage :

```text
Nom :
Rôle :
OS :
Commit testé :

docker compose up : PASS / FAIL
9 composants présents : PASS / FAIL
Gateway health : PASS / FAIL
Catalog health : PASS / FAIL
Listing health : PASS / FAIL
Notification health : PASS / FAIL
Frontend : PASS / FAIL
Connexion USER : PASS / FAIL
USER -> admin = 403 : PASS / FAIL
Création annonce : PASS / FAIL
Listing Service : PASS / FAIL
Queues RabbitMQ : PASS / FAIL
Projection Catalog : PASS / FAIL
Notification Service : PASS / FAIL
Connexion ADMIN : PASS / FAIL
ADMIN -> admin = 200 : PASS / FAIL
scripts/test-microservices.sh : PASS / FAIL
npm run lint : PASS / FAIL
npm test : PASS / FAIL
npm run build : PASS / FAIL
npm run test:e2e : PASS / FAIL
npm run test:perf : PASS / FAIL

Problèmes observés :
- ...

Captures :
- ...
```

Récupérer le commit :

```bash
git rev-parse --short HEAD
```

---

## 15. Dépannage

### Le build Docker échoue avec ECONNRESET

Relancer :

```bash
docker compose build --no-cache
docker compose up -d
```

Les Dockerfiles disposent de retries et timeouts npm renforcés.

### RabbitMQ ne démarre pas / erreur .erlang.cookie

Ne pas supprimer les volumes. Identifier le problème dans les logs, puis redémarrer uniquement RabbitMQ si nécessaire :

```bash
docker compose logs --tail=100 rabbitmq
docker compose up -d rabbitmq
```

Si le problème persiste, conserver les données et demander une intervention ciblée. Une réinitialisation de volumes n'est pas une procédure de recette.

Puis :

```bash
docker compose ps rabbitmq
docker compose logs --tail=100 rabbitmq
```

RabbitMQ doit devenir `healthy`.

Le cookie Erlang défini dans `compose.yaml` est uniquement un réglage de démonstration. Dans un environnement réel, il devra être fourni via un secret.

### Un port est déjà utilisé

Identifier le conteneur :

```bash
docker ps --format "table {{.Names}}\t{{.Ports}}"
```

Ne pas arrêter un conteneur d'un autre projet sans avoir identifié précisément le conflit.

---

## 16. Arrêter ou réinitialiser Collector.shop

Arrêt normal :

```bash
docker compose down --remove-orphans
```

Une remise à zéro destructive n'est pas autorisée dans la recette collective. Préserver les volumes PostgreSQL et RabbitMQ, les données existantes et les identifiants locaux. Utiliser uniquement l'arrêt normal ci-dessus.

---

## 17. Suite du projet

Après validation collective de cette recette :

1. finaliser les derniers contrôles sécurité dans GitHub Actions (#8 / #5) ;
2. réaliser la démonstration Jenkins (#9) ;
3. exécuter et conserver les résultats E2E / performance (#10) ;
4. déployer l'architecture microservices sur Kubernetes / Kind (#11) ;
5. finaliser les contrôles complémentaires de sécurité (#22 ; politique historique #5) ;
6. finaliser Keycloak vs Auth0 ;
7. réaliser la finition UX/UI du site (#18) ;
8. préparer PPT, démonstrations et répétition (#6).


### Référence performance locale enregistrée

Première mesure stable réalisée sur un poste WSL2 / Docker local :

```text
Requests     : 300
Concurrency  : 20
Failures     : 0
Throughput   : 38.41 req/s
p50 latency  : 425.00 ms
p95 latency  : 1070.00 ms
p99 latency  : 1806.27 ms
```

Cette mesure constitue une **baseline de démonstration**, pas une garantie de performance en production. La recette conserve un seuil p95 configurable afin de pouvoir comparer les futurs changements.


### Contrat d'audience JWT du Listing Service (#47)

Le client `collector-web` ajoute l'audience `collector-listing-api` à ses access tokens (pas aux ID tokens). Listing Service exige cette audience, l'issuer du realm, la signature RS256 et une expiration présente et valide. Les rôles USER et ADMIN restent contrôlés séparément. Le démonstrateur comparatif Keycloak/Auth0 n'est pas modifié.

Après intégration de #47, sur une stack locale de démonstration existante, reconstruire et recréer les services concernés :

```bash
docker compose up -d --build --force-recreate keycloak listing-service
```

Se reconnecter pour obtenir de nouveaux jetons ; les anciens jetons sans audience dédiée doivent être refusés. Le realm standard est importé au démarrage depuis l'image Keycloak et ne dispose pas d'un volume nommé dans ce Compose. Si une installation personnalisée conserve déjà le realm, l'import de démarrage ne remplace pas automatiquement un realm existant : l'administrateur doit appliquer le mapper d'audience du JSON versionné, sans suppression de données. Ne jamais utiliser `docker compose down -v` pour cette mise à jour. Pour Kind, utiliser la procédure de recette dédiée et les images reconstruites ; ne supprimer aucun cluster partagé.

Vérifier ensuite la recette distribuée et le smoke API dans l'environnement autorisé. Les tests unitaires avec clés RSA locales couvrent les jetons sans audience, d'audience incorrecte, expirés, sans expiration, de signature ou issuer invalides, ainsi que les décisions USER/ADMIN. Ces fixtures ne sont pas des jetons réels Keycloak. La recette intégrée utilise de vrais jetons du realm et prouve la compatibilité nominale. Ne jamais publier les jetons bruts.


---

## 18. Recette collective FINAL-06

**Responsable métier : Roger (#23).** Base de référence : `f7dec83285bc1608e56a729ac9eb17d26ad868b7`, [CI 48866804887](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48866804887) SUCCESS. L'ancienne issue UX #30 GitLab correspond à [#18 GitHub](https://github.com/BALLOPROTEL/Projet_collaB26/issues/18), fermée ; la PR GitHub #30 est un sujet Jenkins distinct.

### 18.1 Préparation des annonces fictives

Les trois annonces initiales sont créées automatiquement par Catalog Service **seulement si la table est vide** : Figurine collector vintage (49 €), Poster dédicacé (75 €), Baskets édition limitée (129 €). Ne pas vider une table pour les retrouver. Une base déjà utilisée peut contenir d'autres annonces.

Préparer les données suivantes à publier depuis le formulaire USER dans la stack locale isolée, **une fois seulement par session** et avec un suffixe de session unique (par exemple F06-01). Les valeurs sont fictives ; pas de véritable objet vendu, pas de donnée personnelle ni paiement. Ne pas publier sur un environnement partagé ou exposé sans accord. Une photo facultative doit être un fichier de test détenu par l'équipe ou un visuel synthétique sans marque ni visage.

| Référence | Titre à compléter du suffixe de session | Description à saisir | Prix | Photo |
|---|---|---|---:|---|
| D01 | Carte de collection rétro | Carte fictive, état de démonstration, non vendue réellement. | 12,50 € | Non |
| D02 | Figurine de science-fiction | Figurine fictive, dimensions indicatives 15 cm, scénario photo. | 42,50 € | Oui, visuel test |
| D03 | Vinyle édition imaginaire | Pochette et disque fictifs, donnée de recette. | 29,90 € | Non |
| D04 | Appareil photo vintage | Objet fictif, scénario catalogue et format de prix. | 89,00 € | Oui, visuel test |

Ces quatre annonces sont **préparées sur papier, non créées en base à ce stade**. D01 et D02 suffisent pour la recette principale ; D03/D04 sont facultatives. Si un titre de session est déjà visible, le réutiliser comme preuve ou choisir un suffixe inédit ; ne pas créer de doublons inutiles. Ne jamais injecter directement dans la base Catalog : passer par le flux normal Listing → RabbitMQ → Catalog / Notification. Ne pas supprimer de données après la recette ; conserver les annonces identifiées comme fictives.

### 18.2 Matrice de recette

Les résultats CI ci-dessous concernent la base de référence, pas une validation humaine. Les scénarios R06-01 à R06-10 sont à rejouer collectivement sur le même SHA, ou le SHA documentaire fusionné dont le code applicatif est identique. Pour chaque ligne, indiquer PASS / FAIL / NON TESTÉ, identifiant de preuve et commentaire ; aucun PASS par défaut.

| ID | Rôle | Action / attendu | Preuve automatique existante | Recette humaine |
|---|---|---|---|---|
| R06-01 | Visiteur | Ouvrir le catalogue sans connexion, cartes et prix visibles ; zone privée absente. | E2E catalogue public, API 200 | À faire |
| R06-02 | Visiteur | Clavier : skip-link, focus visible ; vérifier mobile/desktop sans débordement. | E2E fondation visuelle ; contrôle ciblé, pas WCAG complet | À faire |
| R06-03 | Visiteur | Vérifier cartes avec/sans photo et états vide/erreur/actualisation. | 2 E2E avec réponses simulées ; distinguer des preuves réelles | À faire si environnement de test autorisé, sinon NON TESTÉ |
| R06-04 | USER | Connexion Keycloak, menu profil, espace membre ; admin masqué. | E2E USER réel, /api/me 200, admin 403 | À faire |
| R06-05 | USER | Publier D01 sans photo ; feedback et annonce visible dans le catalogue. | E2E création réelle, 201 et projection | À faire |
| R06-06 | USER | Publier D02 avec photo ; ouvrir le catalogue dans une session anonyme et vérifier la photo. | E2E photo réelle, URL publique 200 | À faire |
| R06-07 | Équipe technique | Exécuter scripts/test-microservices.sh ; Listing, RabbitMQ, Catalog et Notification confirmés. | Recette distribuée PASS, Redis testé séparément | À faire |
| R06-08 | ADMIN | Se connecter, ouvrir Administration, statistiques réelles visibles ; accès 200. | E2E ADMIN réel, /admin/stats 200 | À faire |
| R06-09 | USER / ADMIN | Se déconnecter ; vérifier disparition des panneaux privés et refus API sans token ; aucun jeton dans les captures. | Smoke 401 sans/invalide, contrôles 403/200 ; E2E USER et ADMIN logout réels, reload puis nouveau login Keycloak (CI 48874519470) | À faire |
| R06-10 | Roger / équipe | Vérifier compréhension de l'UX, limites du prototype, absence de fausse transaction. | Lecture backlog, UX #18 fermée ; appréciation humaine non automatisée | À faire |

Les 11 E2E certifiés sur main 35ad83af incluent également deux tests de robustesse (rendu littéral des balises et échec inattendu du démarrage). Ne pas les présenter comme des parcours utilisateurs supplémentaires. Les cas simulés de R06-03 ne doivent pas conduire à provoquer une panne sur une stack utilisée par d'autres.

### 18.3 Scénario de soutenance proposé (segment fonctionnel 4 minutes, à arbitrer en FINAL-08)

| Durée indicative | Présentation |
|---|---|
| 40 s | Roger : besoin C2C, catalogue public, 3 objets initiaux ou données locales existantes. |
| 80 s | USER : connexion, publier D01 ou D02, vérifier l'apparition de l'annonce. |
| 50 s | Lead Dev / architecte : montrer le résultat du flux Listing → RabbitMQ → Catalog / Notification. |
| 40 s | ADMIN : vue d'administration et preuve du refus USER, sans prétendre modérer les annonces. |
| 30 s | Roger : valeur démontrée et limites V1 (paiement/commission, contrôle avant publication, chat, fraude). |

Prévoir des captures expurgées en secours si le direct échoue. Ne pas présenter une capture simulée comme une exécution réelle.

### 18.4 Validation et critères #23

- [x] Cadrage des 24 stories V1 et 7 évolutions conservé, état prototype documenté dans le [backlog](../01-product-owner/backlog-fonctionnel.md).
- [x] Scénario, annonces fictives et matrice de recette préparés.
- [x] Preuves automatisées consolidées : [CI 48874519470](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48874519470) SUCCESS sur main 35ad83af, 11/11 E2E, recette distribuée PASS, p95 60,14 ms / 300 requêtes. Les tests de déconnexion prouvent la fin de session navigateur, pas la révocation des anciens jetons.
- [ ] Exécution collective R06-01 à R06-10 avec SHA, date, participants, résultats et captures expurgées ; défauts bloquants traités, cas non testés explicités.
- [ ] Validation de Roger : backlog et UX acceptés ou réserves documentées ; pas d'approbation en son nom.
- [ ] Validation du scénario et du contenu PO pour FINAL-08 ; répétition chronométrée reportée à FINAL-09.

Ne clôturer #23 qu'après satisfaction des critères applicables ou décision explicite et tracée du responsable habilité sur les réserves. Les suivis sécurité #22, Jenkins consolidé #20 et autres réserves FINAL-04/05 restent ouverts indépendamment.

Compte rendu : date / SHA complet / environnement / participant et rôle / ID scénario / résultat / preuve / écart / décision du PO. Conserver les captures dans l'espace de preuves de l'équipe, pas les secrets ni les jetons dans Git.

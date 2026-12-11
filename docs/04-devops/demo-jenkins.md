# Démonstration Jenkins — Collector.shop

## Objectif

Jenkins est la seconde solution CI/CD de démonstration de Collector.shop. Le scénario reste comparable à GitHub Actions : récupération du code, installation, qualité, tests, audit de dépendances, build, construction des images Docker et recette distribuée.

L'instance est volontairement **locale et pédagogique**. Elle ne doit pas être considérée comme une configuration Jenkins de production.

## 1. Préparer le poste

Le dépôt doit être à jour et Docker doit fonctionner.

```bash
git checkout main
git pull --ff-only
docker version
docker compose version
```

Arrêter la stack Collector.shop lancée manuellement avant la démonstration Jenkins afin d'éviter les conflits de noms de conteneurs :

```bash
docker compose -f compose.yaml -f compose.monitoring.yaml down
```

Les nouvelles recettes Jenkins génèrent un fichier `.env` privé dans le workspace uniquement si les volumes PostgreSQL du projet Jenkins n'existent pas encore. Pour un workspace existant ou restauré, renseigner les mots de passe correspondant aux bases déjà initialisées (variables `CATALOG_DB_PASSWORD` et `LISTING_DB_PASSWORD`), sans les écrire dans Git ni les logs. En cas de volumes existants sans configuration, le pipeline s'arrête explicitement ; voir le [guide PostgreSQL](../security/remediation-postgres-credentials.md). Ne pas effacer les volumes Jenkins ou PostgreSQL pour contourner ce contrôle.

## 2. Démarrer Jenkins (SonarCloud)

Le choix pour FINAL-04B est SonarQube Cloud (SonarCloud), instance européenne. Le serveur SonarQube local livré par l'équipe est conservé dans le dépôt comme alternative historique, mais n'est plus nécessaire à ce pipeline. Ne supprimer aucun volume ni projet existant.

```bash
docker compose -f compose.jenkins.yaml up -d --build
```

Si Jenkins a déjà été lancé avec le fichier Compose SonarQube combiné, conserver son volume Jenkins et arrêter seulement les services SonarQube locaux avec les mêmes fichiers et paramètres qu'au démarrage. Aucun serveur local ni webhook entrant n'est requis pour SonarCloud.

Suivre le démarrage :

```bash
docker compose -f compose.jenkins.yaml ps
docker compose -f compose.jenkins.yaml logs --tail 80 jenkins
docker compose -f compose.jenkins.yaml exec -T jenkins docker buildx version
```

Accès :

```text
http://localhost:8083
```

Compte pédagogique par défaut :

```text
Utilisateur : admin
Mot de passe : CollectorDemo2026!
```

Il est possible de remplacer ces valeurs au démarrage :

```bash
JENKINS_ADMIN_ID=collector \
JENKINS_ADMIN_PASSWORD='MonMotDePasseDemo' \
docker compose -f compose.jenkins.yaml up -d --build
```

## 3. Pipeline créé automatiquement

Jenkins Configuration as Code crée automatiquement le job :

```text
collector-shop
```

Le job pointe vers :

```text
https://github.com/BALLOPROTEL/Projet_collaB26.git
branche : main
script : Jenkinsfile
```

Aucune création manuelle du job n'est nécessaire. Le paramètre `DEMO_FAILURE` est provisionné dès la création du job, avant le premier build.

### Configuration SonarCloud requise avant la recette

1. Réutiliser le [projet existant](https://sonarcloud.io/summary/new_code?id=BALLOPROTEL_Projet_collaB26&branch=main), organisation `balloprotel`, clé `BALLOPROTEL_Projet_collaB26` (confirmées le 10/12/2026). Ne pas créer de doublon. Vérifier Administration > Analysis Method : si l'analyse automatique est active, coordonner le basculement vers CI-based avec la mise en service d'un scan CI régulier, afin de conserver les analyses de PR et de main. Ne pas désactiver l'analyse automatique isolément avant que la relève soit prête.
2. Générer un token d'analyse autorisé pour ce projet, ou réutiliser un credential déjà configuré dans Jenkins. Dans Manage Jenkins > Credentials, ajouter un Secret text d'ID `sonarcloud-token`. Ne jamais committer ni transmettre le token dans un chat.
3. Dans Manage Jenkins > Tools, vérifier l'installation SonarScanner nommée exactement `SonarScanner` (CLI compatible, de préférence 7.1 ou ultérieure). Le scanner réutilise LCOV et le périmètre de tests établi par Yvan. Le fichier `sonar-cloud.properties` centralise les paramètres Cloud communs aux deux pipelines, élargit les sources au dépôt (`sonar.sources=.`), y compris scripts et infrastructure, et classe les tests sous `apps`, `services`, `tests` et `scripts`. Le fichier local historique `sonar-project.properties` reste intact. Seuls tests (classés en tant que tels) et artefacts générés sont exclus des sources principales. Comparer les composants et métriques analysés avec le dernier rapport automatique avant de considérer la nouvelle baseline comparable ; ne pas réduire le périmètre pour faire disparaître les alertes.
4. Dans Build with Parameters, utiliser les clés publiques confirmées à l’étape 1 pour les deux builds. Lors du premier lancement après provisioning Job DSL, renseigner la clé projet si le champ est vide. Le Jenkinsfile définit ensuite les valeurs par défaut. Ne pas confondre la clé publique du projet et le token secret.
5. Le scanner attend le résultat du Quality Gate via `sonar.qualitygate.wait=true` (600 secondes maximum). Un gate rouge, une analyse en erreur ou un timeout bloque le pipeline. Aucun webhook vers localhost, abonnement Team ou exposition de Jenkins n'est nécessaire pour cette méthode de polling documentée. Vérifier le résultat réel avant certification.

Référence : [paramètres SonarCloud — Quality Gate](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui).

## 4. Pipeline nominal

Dans Jenkins :

1. ouvrir `collector-shop` ;
2. cliquer **Build with Parameters** ;
3. laisser `DEMO_FAILURE=false` ;
4. lancer le build.

Étapes attendues :

```text
Checkout
  ↓
Repository structure
  ↓
Install dependencies
  ↓
Lint
  ↓
Unit tests + LCOV
  ↓
SonarCloud Analysis & Quality Gate (bloquant)
  ↓
Build workspaces
  ↓
Dependency security audit
  ↓
Build container images
  ↓
Distributed integration
```

La dernière étape démarre réellement les microservices et exécute :

```bash
bash scripts/test-microservices.sh
```

Le résultat nominal attendu est :

```text
RECETTE MICROSERVICES: PASS
Collector.shop Jenkins pipeline succeeded.
```

## 5. Démonstration d'un pipeline bloqué

Relancer **Build with Parameters** avec :

```text
DEMO_FAILURE=true
```

Après les contrôles réels, le pipeline exécute volontairement :

```bash
npm run ci:demo-failure
```

Le build Jenkins doit devenir rouge.

Cette démonstration permet d'expliquer qu'un pipeline CI ne se contente pas d'exécuter des commandes : un contrôle bloquant empêche la livraison d'être considérée comme valide.

## 6. Comparaison avec GitHub Actions

Les deux outils couvrent le même noyau :

| Étape | GitHub Actions | Jenkins |
|---|---|---|
| Checkout | Oui | Oui |
| Installation npm | Oui | Oui |
| Lint ESLint | Oui | Oui |
| Tests unitaires | Oui | Oui |
| Audit npm | Oui | Oui |
| Build | Oui | Oui |
| Images Docker | Oui | Oui |
| Recette microservices | Oui | Oui |
| Échec volontaire | Oui | Oui |
| E2E Playwright | Oui | Pas dans la démo Jenkins actuelle |
| SonarCloud + Quality Gate | Job dédié, import LCOV et gate bloquant | Obligatoire, même configuration |
| Gitleaks / Semgrep / Trivy / ZAP / SBOM | Oui | Non dans le Jenkinsfile actuel |

GitHub Actions reste le pipeline principal du projet. Jenkins sert de seconde implémentation comparative auto-hébergée.

## 7. Particularité Docker de la démo

Jenkins accède au moteur Docker du poste grâce au montage :

```text
/var/run/docker.sock
```

Cela donne au conteneur Jenkins des privilèges très importants sur le moteur Docker de la machine. **Ce choix est acceptable uniquement pour la démonstration locale du projet.**

Dans un environnement professionnel, on privilégierait un agent Jenkins isolé, des runners dédiés ou une stratégie de build plus cloisonnée.

## 8. Nettoyage

Arrêter Jenkins sans supprimer son historique :

```bash
docker compose -f compose.jenkins.yaml down
```

Ne pas utiliser `down -v` pour une recette normale : le volume Jenkins contient les preuves et la configuration. Les anciennes stacks SonarQube locales sont conservées sans modification.

Le pipeline nettoie lui-même les conteneurs applicatifs Collector.shop après chaque exécution.

## 9. Preuves à conserver pour la soutenance

Captures recommandées :

- page du job `collector-shop` ;
- vue des stages d'un pipeline vert ;
- console avec `RECETTE MICROSERVICES: PASS` ;
- pipeline volontairement rouge avec `DEMO_FAILURE=true` ;
- comparaison GitHub Actions / Jenkins.

Ces captures seront utilisées plus tard dans le support final de soutenance.

## 10. Critères FINAL-04B

Pour chaque build, conserver le SHA exact du checkout, le résultat, le statut du Quality Gate et la ligne `RECETTE MICROSERVICES: PASS`. Le build rouge doit atteindre `npm run ci:demo-failure` après tous les contrôles normaux et afficher `DEMO CI FAILURE`, code 1. Un échec du scanner, du gate ou de l'intégration n'est pas une preuve rouge volontaire. Utiliser le même SHA pour les deux builds, sans changement de seuil. Le frontend interne est sur `http://web:8080` depuis la PR #34. Les deux builds restent à exécuter ; la présence du guide ne vaut pas certification.

La PR historique #30 n'est pas une base à fusionner telle quelle : son Jenkinsfile précède l'intégration SonarQube dans main. Cette recette réutilise le travail de Yvan (configuration d'analyse et LCOV) et de Nouhaila (pipeline Jenkins), avec SonarCloud comme service d'analyse et le gate toujours bloquant. Aucun résultat cloud n'est revendiqué avant validation réelle des builds. La configuration CI SonarCloud est partagée avec GitHub Actions (#25) ; sa première exécution réelle reste à certifier.


### Baseline de transition — 10/12/2026

Sur `main@1391178`, le check externe SonarCloud est FAILED (fiabilité D, sécurité C). Le check de la PR #39 au SHA `916f174` est SUCCESS sur ses changements uniquement. Les deux résultats ne se contredisent pas. Ne pas déclarer main vert à partir du résultat d'une PR. L'analyse automatique ne prend pas en charge l'import de couverture et ne doit pas être exécutée simultanément avec SonarScanner. La bascule vers une analyse CI doit conserver les analyses de main/PR ; suivre #25. Référence : https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/test-coverage/javascript-typescript-test-coverage


### Incident build #2 — Docker Buildx

Le build local #2 sur `d1a1293` a réussi le checkout, les 24 tests, l'import LCOV, SonarCloud (QUALITY GATE STATUS: PASSED), le build applicatif et l'audit npm au seuil HIGH. Le build Docker a échoué ensuite : plugin Buildx absent, repli sur le builder classique, puis `Cannot mkdir: /src/gosu is not a directory` sur l'ADD Git du Dockerfile PostgreSQL. L'intégration et l'échec volontaire n'ont pas été exécutés.

L'image Jenkins installe désormais `docker-buildx-plugin` ; le Jenkinsfile active BuildKit et vérifie le builder avant les tests. Après fusion du correctif, reconstruire et recréer Jenkins sans supprimer son volume :

```bash
git pull --ff-only origin main
docker compose -f compose.jenkins.yaml up -d --build --force-recreate
docker compose -f compose.jenkins.yaml exec -T jenkins docker buildx version
```

Le volume nommé conserve credentials, outils et historique. Ne pas utiliser `down -v`. Le workflow `jenkins-image-recipe.yml` vérifie la présence de Buildx dans l'image Jenkins et la construction réelle de PostgreSQL à travers ce client sur un runner isolé. Il ne remplace pas les deux builds Jenkins locaux.


### Certification finale — builds #3 et #4

Les deux builds locaux sur `e6d7284` sont certifiés, nominal SUCCESS et rouge exclusivement volontaire. Consulter [les preuves et limites](preuves-cicd-2026-12-10.md). Cette certification supersède les états historiques d'attente documentés ci-dessus. Les captures finales restent à conserver (#20/#6).


### Réconciliation historique de la contribution Jenkins — FINAL-07

La PR [#30](https://github.com/BALLOPROTEL/Projet_collaB26/pull/30) est réconciliée en conservant comme parent historique son ancien head `946db330493cd4e63f7b3be61730c9805699099a`, qui contient les trois commits de la contribution originale de Nouhaila (head `8d8a956df8c53c091c9a5ac4bda40fba730e9e1b`). Le contenu technique de référence reste celui de `main@35ad83af91d18f86e27caad1e84639e502108ae9` : aucune régression vers les anciens manifests ni réintroduction du workflow expérimental `jenkins-recipe.yml`.

| Contribution historique | Situation dans main consolidé |
|---|---|
| Checkout SCM, job collector-shop | Conservés ; GitHub, branche main et Jenkinsfile versionné. |
| Installation npm ci, lint, tests, build, audit | Conservés et renforcés (ignore-scripts, couverture JS/Python, SonarCloud bloquant). |
| Construction Compose, attente des services, recette distribuée | Conservées ; Buildx/BuildKit, frontend interne 8080 et protection des volumes PostgreSQL ajoutés. |
| Nettoyage non destructif et échec intentionnel | Conservés ; DEMO_FAILURE provisionné dès la création du job. |
| Ancien workflow Jenkins automatisé de #30 | Non réintroduit : deux findings P1 historiques (paramètre non provisionné, checkout léger d'un SHA brut). La configuration actuelle provisionne les paramètres et sélectionne main ; la recette image moderne est distincte. |

La réconciliation doit être intégrée par **merge commit, pas squash**, pour conserver l'ascendance de la contribution originale. La certification historique des builds #3/#4 sur e6d7284 reste valide pour cette baseline. Elle ne remplace pas les deux builds locaux sur la version finale, suivis dans #20 ; ne pas fermer ce dernier sur la seule réconciliation Git. La recette image Jenkins [48863387833](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48863387833) est également une preuve distincte. Ne pas supprimer de volumes.

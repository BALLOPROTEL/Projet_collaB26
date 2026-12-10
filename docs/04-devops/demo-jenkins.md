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

## 2. Démarrer Jenkins et SonarQube

Le Jenkinsfile actuel impose une analyse SonarQube et un Quality Gate bloquant. Il ne faut ni supprimer ces étapes ni déclarer un pipeline vert sans analyse. Deux fichiers Compose SonarQube coexistent ; utiliser **une seule** stack, `compose.sonarqube.yaml` par défaut, ou `compose.sonar.yaml` si l'équipe possède déjà un serveur et ses données dans cette variante. Ne pas démarrer les deux sur le port 9000. Ne pas réinitialiser les volumes existants.

Pour une nouvelle installation de démonstration dans Git Bash, définir un mot de passe de base SonarQube dans la session, sans le committer :

```bash
read -rs -p 'Mot de passe PostgreSQL SonarQube : ' SONAR_DB_PASSWORD; echo
export SONAR_DB_PASSWORD
docker compose -f compose.jenkins.yaml -f compose.sonarqube.yaml up -d --build
```

Utiliser le mot de passe existant si la base est déjà initialisée. Les deux services partagent le réseau Compose ; depuis Jenkins, SonarQube répond à `http://sonarqube:9000`. Depuis le navigateur : http://localhost:9000 et http://localhost:8083. Attendre la disponibilité effective de SonarQube (`curl -fsS http://localhost:9000/api/system/status`, statut UP). Si la machine manque de mémoire, arrêter les autres workloads de démonstration sans supprimer leurs volumes.

Suivre le démarrage :

```bash
docker compose -f compose.jenkins.yaml ps
docker compose -f compose.jenkins.yaml logs --tail 80 jenkins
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

### Configuration SonarQube requise avant la recette

1. Dans SonarQube, créer ou retrouver le projet de clé `Collector.shop` (voir `sonar-project.properties`). Utiliser un token d'analyse de démonstration, à ne jamais enregistrer dans Git ou les journaux.
2. Dans Jenkins > Manage Jenkins > Credentials, enregistrer le token comme Secret text. Dans System > SonarQube installations, définir le serveur nommé exactement `SonarQube`, URL interne `http://sonarqube:9000`, et sélectionner ce credential.
3. Dans Manage Jenkins > Tools, ajouter une installation SonarScanner nommée exactement `SonarScanner`. Utiliser une version compatible et l'installation automatique ou un chemin effectivement présent.
4. Dans SonarQube > Administration > Configuration > Webhooks (ou configuration du projet), créer un webhook vers `http://jenkins:8080/sonarqube-webhook/` (slash final). Cette URL suppose la stack Compose combinée ci-dessus.
5. Vérifier le Quality Gate réellement appliqué et conserver son résultat. Ne pas modifier les seuils ou ignorer le gate pour faire passer la recette. Si le gate échoue, analyser les résultats avant toute correction.

Références : [configuration Jenkins/SonarQube](https://docs.sonarsource.com/sonarqube-community-build/analyzing-source-code/ci-integration/jenkins-integration/global-setup) et [webhook de Quality Gate](https://docs.sonarsource.com/sonarqube-server/2026.1/analyzing-source-code/ci-integration/jenkins-integration/pipeline-pause).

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
SonarQube Analysis
  ↓
Quality Gate (bloquant)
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
| SonarQube + Quality Gate | Non dans le pipeline GitHub actuel | Obligatoire |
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

Pour arrêter également SonarQube après la démonstration, sans supprimer les données, utiliser les mêmes fichiers qu'au démarrage :

```bash
docker compose -f compose.jenkins.yaml -f compose.sonarqube.yaml down
```

Ne pas utiliser `down -v` pour une recette normale : les volumes Jenkins et SonarQube contiennent les preuves et la configuration.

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

La PR historique #30 n'est pas une base à fusionner telle quelle : son Jenkinsfile précède l'intégration SonarQube dans main. Cette recette part du Jenkinsfile actuel et préserve le gate. Une automatisation complète du provisioning SonarQube peut être traitée ensuite si nécessaire.

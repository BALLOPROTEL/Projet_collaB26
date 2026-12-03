# Recette de basculement GitHub

## 1. Sauvegardes avant basculement

Depuis Git Bash ou WSL sur un poste administrateur, dans un répertoire neuf :

```bash
git clone --mirror https://gitlab.com/BALLOPROTEL/Projet_collaB26.git collector-gitlab.git
git -C collector-gitlab.git fsck --full
git -C collector-gitlab.git bundle create ../collector-gitlab.bundle --all
git -C collector-gitlab.git bundle verify ../collector-gitlab.bundle
git clone --mirror https://github.com/BALLOPROTEL/Projet_collaB26.git collector-github.git
git -C collector-github.git fsck --full
git -C collector-github.git bundle create ../collector-github.bundle --all
git -C collector-github.git bundle verify ../collector-github.bundle
```

Le bundle ne couvre pas issues, MR, pièces jointes, artefacts ni objets LFS externes. Effectuer aussi l'export de projet via GitLab > Settings > General > Advanced > Export project ; conserver l'archive hors dépôt. Vérifier séparément les objets LFS et les pièces jointes, ainsi que les données éventuellement non incluses dans l'export. Ne pas supprimer GitLab.

## 2. Labels

Inventaire des 10 labels GitLab (aucune issue source n'en utilise) :

| Nom | Couleur |
|---|---|
| accessibility | f143ab |
| bug | d73a4a |
| documentation | 0075ca |
| duplicate | cfd3d7 |
| enhancement | a2eeef |
| good first issue | 7057ff |
| help wanted | 008672 |
| invalid | e4e669 |
| question | d876e3 |
| wontfix | ffffff |

Comparer sur [GitHub Labels](https://github.com/BALLOPROTEL/Projet_collaB26/labels). Créer les manquants et ajuster les couleurs si nécessaire ; ne pas supprimer d'autres labels sans revue. Aucun milestone source.

## 3. Kanban

Créer un GitHub Project rattaché au dépôt, importer les 25 issues, vérifier 14 fermées et 11 ouvertes. Mettre les 14 fermées dans Done ; répartir les ouvertes entre Todo et In progress uniquement selon des preuves de l'ancien board ou l'état réel. Ne pas inventer l'avancement ni modifier les affectations avant la dernière étape. Comparer les colonnes GitLab d'origine si elles sont disponibles.

## 4. Protection de main

Dans [Settings > Branches](https://github.com/BALLOPROTEL/Projet_collaB26/settings/branches), créer une règle pour main : PR obligatoire, checks requis et branche à jour, pas de force push ni suppression. Sélectionner les quatre checks réellement affichés par GitHub :
- Structure & configuration
- Lint, unit tests, build & dependency audit
- Microservices, Redis & Playwright
- Performance smoke test

Le job Intentional failure demonstration ne doit pas être requis, car il est conditionnel. Ne pas exiger d'approbation indépendante avant l'ouverture des accès si un seul mainteneur est disponible ; réévaluer ce réglage à la fin. Vérifier que la règle s'applique également aux administrateurs et tester une PR normale. Les intitulés exacts doivent être confirmés dans l'interface.

## 5. Recette technique

- CI PR et main vertes sur les SHA réellement fusionnés.
- Démonstration GitHub Actions rouge volontaire et run normal vert ensuite.
- Recette fonctionnelle : voir [TESTS-EQUIPE](../05-prototype/TESTS-EQUIPE.md).
- Jenkins : [guide](demo-jenkins.md) ; exécuter sur un environnement Docker dédié et isolé (le montage du socket Docker est privilégié et la démo peut supprimer des volumes).
- Kind : [guide](demo-kind.md) ; environnement local dédié, valider le déploiement et smoke tests.
- SonarQube local : la validation Compose n'est pas une analyse réelle. Utiliser une valeur locale de SONAR_DB_PASSWORD non versionnée. SonarCloud reste une tâche distincte (#25).
- Vérifier les secrets, permissions Actions et intégrations nécessaires sans publier de credentials.
- Après accord de l'équipe pour arrêter les écritures GitLab, comparer une dernière fois branches, issues, commentaires et MR. Conserver les branches de travail non intégrées ; supprimer seulement les branches de migration fusionnées après vérification. Aucun push forcé.
- En toute dernière étape : inviter les collaborateurs et rétablir les affectations validées.

Ce document est un protocole, pas une preuve d'exécution des opérations d'administration ou des recettes locales.

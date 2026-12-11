# D6-D2 — API monolithique historique (#61)

Ce composant ne fait pas partie des workspaces actifs ni des stacks Compose/Kind du prototype. Le conserver pour la traçabilité, sans le remettre en service.

Le lockfile autonome a été généré avec npm (Node 20.20.2) dans apps/api, option --workspaces=false, lors du [run expérimental 48749742560](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48749742560). Trois tests unitaires, build et audit npm production zéro. Artefact 16501853294. Le blob importé a été vérifié identique à la sortie git hash-object du runner : a776abcb17503e96a15a1d6e43a161813837596c. Aucun lockfile racine modifié.

Le Dockerfile utilise npm ci --omit=dev --ignore-scripts et conserve son exécution non-root. La recette dédiée construit l'image, vérifie le démarrage avec une base PostgreSQL jetable isolée, le catalogue, les refus anonymes et l'utilisateur non-root, puis produit Trivy/SBOM avec seuil HIGH/CRITICAL sans exception. Cette recette ne valide pas toute la sécurité du monolithe (notamment audience JWT et fonctions historiques). Ne pas l'utiliser en production.

Les deux alertes S8543/S6505 sont ciblées ; vérifier leur statut réel après fusion et analyse de main. Aucune modification du Quality Gate. Le workflow expérimental #63 n'est pas à fusionner.

## Remédiation de l'image de base

Le premier run dédié [48750040244](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48750040244) a réussi les tests, le build et le smoke isolé, mais Trivy a bloqué l'image node:20-alpine (Alpine 3.23.4). Rapport non filtré 16502677892 : 14 occurrences HIGH OS (7 CVE distinctes) et 37 occurrences Node.js (35 HIGH, 2 CRITICAL), notamment l'outillage npm embarqué. Ce sont des occurrences par composant, pas 51 CVE distinctes. Audit npm applicatif : 0.

Le Dockerfile adopte le modèle multi-stage des services actifs : Node 24/Alpine 3.24 au build, Alpine 3.24 mise à jour et seulement le binaire Node, les dépendances runtime, le manifeste et les sources dans l'image finale. npm n'est plus embarqué ; démarrage direct avec dumb-init, non-root. Le lockfile reste identique. Ce changement de version Node du runtime est volontaire et nécessite une nouvelle recette réelle, pas une exception Trivy. Ne pas considérer la remédiation confirmée avant résultats du dernier SHA.

## Retrait du composant historique — FINAL-07

Après fusion #64 et vérification des 12 alertes Dockerfile de #61 FIXED, le monolithe est retiré de l'arbre actif sous accord Owner. La recette legacy [48798420628](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48798420628) était SUCCESS ; archive 16529860561 relue (CRC OK, SBOM 109 composants, Trivy Alpine et Node.js zéro vulnérabilité). Le code, le lock, les tests et [le workflow dédié](https://github.com/BALLOPROTEL/Projet_collaB26/blob/86268b8da39affb115d6f85770de8d6001cabc67/.github/workflows/legacy-api-recipe.yml) restent dans la baseline [86268b8d](https://github.com/BALLOPROTEL/Projet_collaB26/tree/86268b8da39affb115d6f85770de8d6001cabc67/apps/api). La suppression du workflow est limitée à l'image retirée ; aucun contrôle des images actives ni seuil modifié. Pas de suppression de données ou de volumes, pas de réécriture historique. Les anciennes commandes ci-dessus documentent le travail réalisé, pas une procédure active.

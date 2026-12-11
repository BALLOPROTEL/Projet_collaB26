# D6-D2 — API monolithique historique (#61)

Ce composant ne fait pas partie des workspaces actifs ni des stacks Compose/Kind du prototype. Le conserver pour la traçabilité, sans le remettre en service.

Le lockfile autonome a été généré avec npm (Node 20.20.2) dans apps/api, option --workspaces=false, lors du [run expérimental 48749742560](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48749742560). Trois tests unitaires, build et audit npm production zéro. Artefact 16501853294. Le blob importé a été vérifié identique à la sortie git hash-object du runner : a776abcb17503e96a15a1d6e43a161813837596c. Aucun lockfile racine modifié.

Le Dockerfile utilise npm ci --omit=dev --ignore-scripts et conserve son exécution non-root. La recette dédiée construit l'image, vérifie le démarrage avec une base PostgreSQL jetable isolée, le catalogue, les refus anonymes et l'utilisateur non-root, puis produit Trivy/SBOM avec seuil HIGH/CRITICAL sans exception. Cette recette ne valide pas toute la sécurité du monolithe (notamment audience JWT et fonctions historiques). Ne pas l'utiliser en production.

Les deux alertes S8543/S6505 sont ciblées ; vérifier leur statut réel après fusion et analyse de main. Aucune modification du Quality Gate. Le workflow expérimental #63 n'est pas à fusionner.

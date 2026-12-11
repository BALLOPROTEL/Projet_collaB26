# Reproductibilité npm des images — D6-D1 / #61

Le prototype actif est un monorepo npm : les cinq workspaces partagent le lockfile racine. Les Dockerfiles installaient auparavant un manifeste isolé sans lockfile, via npm install. Les versions transitives pouvaient donc différer du pipeline.

La proposition utilise npm ci avec le lockfile racine, les cinq manifestes, le workspace ciblé et --include-workspace-root=false. Les scripts d'installation sont désactivés (--ignore-scripts). Les services omettent les dépendances de développement ; Vite reste disponible uniquement pendant la construction web. Les sources web sont copiées explicitement (index.html et src), sans réimporter un node_modules local. Les services conservent les images de base, le runtime non root, dumb-init et les paramètres de retries. Les copies runtime sont limitées aux modules installés, au manifeste racine ESM, au service et au code partagé nécessaire ; le lockfile racine et les autres sources ne sont pas copiés dans les images finales. Gateway adopte les chemins services/api-gateway/src et shared comme dans #50 ; vérifier la combinaison après fusion.

Les alertes SonarCloud S8543/S6505 de ces cinq Dockerfiles sont ciblées ; leur disparition reste à confirmer sur main. Le sixième Dockerfile (apps/api, monolithe historique) n'est pas un workspace et nécessite un lockfile distinct généré par npm. Il ne fait pas partie de cette PR.

## Critères de recette

- Builds réels des cinq images, absence des outils dev (c8, ESLint, Playwright) dans les services, build Vite et Nginx fonctionnels.
- Contrôles Trivy et SBOM sans modification des seuils ni des exceptions ; si le lockfile révèle une vulnérabilité runtime, ouvrir une remédiation ciblée plutôt que revenir à npm install.
- Recette Compose, E2E, performance, monitoring et Kind.
- Après fusion des PR #50, #53 et #60, recertifier la combinaison, car #53 change le lockfile et #50/#60 les chemins ou la configuration. #37 traite séparément les exceptions Keycloak. Aucun changement de lockfile ni de versions d'images ici.

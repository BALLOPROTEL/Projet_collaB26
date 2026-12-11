# Externalisation des identifiants PostgreSQL — D6-C / #59

## Périmètre

Quatre alertes SonarCloud S6698 concernent les URI PostgreSQL versionnées de Compose et Kind. Ce lot retire aussi les mots de passe PostgreSQL littéraux associés. Les identifiants historiques de démonstration doivent être considérés comme publics ; retirer les valeurs du HEAD ne les efface pas de l'historique Git. Aucun incident réel n'a été démontré. RabbitMQ, Keycloak et les autres paramètres pédagogiques restent hors de ce lot.

- Compose : deux variables obligatoires, `CATALOG_DB_PASSWORD` et `LISTING_DB_PASSWORD`, dans l'environnement ou un fichier `.env` local non versionné. Configuration PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD séparée, sans interpolation dans une URI.
- Kind : le script crée un Secret `collector-postgres-secrets` dans le namespace, à partir d'un fichier temporaire privé, puis le supprime. Les manifests ne contiennent plus les valeurs PostgreSQL.
- Services : DATABASE_URL reste pris en charge pour les déploiements existants qui l'utilisent ; ne pas le définir en même temps que les paramètres PG* si l'on veut utiliser ces derniers.
- Génération : deux valeurs aléatoires indépendantes (24 octets chacune), fichier créé avec permissions restreintes, refus d'écrasement et des liens symboliques. Aucune valeur affichée.
- Les secrets locaux sont exclus du contexte de build Docker ; ne pas publier `.env`, les valeurs de `docker compose config`, les objets Secret ou les inspections de conteneurs contenant des identifiants.

## Installation neuve

Seulement si les bases ne sont pas déjà initialisées :

```bash
bash scripts/prepare-postgres-env.sh --compose .env
docker compose config -q
docker compose up -d --build --wait --wait-timeout 180
bash scripts/test-microservices.sh
```

Si un fichier `.env` existe, ne pas l'écraser : renseigner les deux variables manquantes via un éditeur local et un générateur de mots de passe fiable, sans afficher ni publier les valeurs. Garder le fichier privé et sauvegarder les identifiants dans un coffre adapté.

## Migration de bases existantes

Les variables POSTGRES_PASSWORD de l'image PostgreSQL n'effectuent pas une rotation des mots de passe sur une base déjà initialisée.

1. Identifier précisément le projet Compose, les deux volumes et les comptes. Sauvegarder les bases et vérifier la possibilité de restauration.
2. Pour une transition compatible, fournir les mots de passe **effectivement configurés** dans les deux bases au fichier local ou au gestionnaire de secrets. Si une valeur historique a été utilisée, elle n'est pas considérée confidentielle.
3. Planifier une rotation administrée des comptes PostgreSQL (par exemple avec la commande interactive `\\password` de psql dans une session d'administration autorisée, sans valeur en argument ni dans les journaux). Arrêter les clients le temps de la rotation, mettre à jour le coffre et les variables au même moment. Ne pas réinitialiser les volumes.
4. Recréer uniquement les conteneurs concernés, vérifier la santé, la recette nominale, la conservation des données et la restauration si nécessaire. Si échec, utiliser la procédure de récupération approuvée et ne jamais supprimer les volumes pour contourner une authentification refusée.

La rotation réelle des bases de l'équipe ne fait pas partie de cette PR et doit être effectuée explicitement par les responsables. Pour Jenkins, conserver la configuration correspondant à ses volumes ; l'absence de fichier et la présence de volumes provoquent un refus explicite.

Kind est une recette locale jetable. Le script refuse un cluster existant sauf `KIND_RECREATE=1` explicite. Pour un cluster persistant, fournir un Secret géré et migrer les comptes sans recréer le cluster. Un Secret Kubernetes n'est pas un coffre : protéger RBAC, accès au nœud, chiffrement au repos et journaux pour un environnement réel.

## Validation

Tests de configuration (variables obligatoires, génération privée sans écrasement, lien symbolique refusé), tests unitaires de compatibilité DATABASE_URL/PG*, CI complète, monitoring, Kind et recette Jenkins effective. Vérifier les quatre clés SonarCloud après fusion et analyse de main ; aucune suppression manuelle ni modification des seuils. Ne pas déclarer les alertes closes avant cette vérification.

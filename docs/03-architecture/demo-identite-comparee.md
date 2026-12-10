# FINAL-04C — Recette Keycloak et choix d'identité

**Responsables :** Yvan (architecture), Oumou (sécurité), Seydou (Lead Dev). Suivi #3.

## Décision du 10/12/2026

Keycloak demeure l'unique fournisseur d'identité du prototype Collector.shop. Le Lead Dev a explicitement écarté l'implémentation Auth0. Ne créer ni tenant, ni application, ni client, ni secret Auth0. Aucun nouveau démonstrateur multi-IdP n'est nécessaire. Conserver la [comparaison théorique Keycloak / Auth0](comparaison-keycloak-auth0.md) pour expliquer l'arbitrage auto-hébergement/service managé.

## Recette du prototype existant

Utiliser le realm `collector`, le client `collector-web`, les profils de démonstration USER/ADMIN et les routes réelles du gateway. Ne pas modifier le code métier ni la configuration d'identité pour cette recette.

| Profil | GET /api/me | GET /api/admin/stats |
|---|---:|---:|
| Anonyme | 401 attendu | 401 attendu |
| USER | 200 validé | 403 validé |
| ADMIN | 200 attendu | 200 validé |

Preuves déjà observées : builds Jenkins #3 (SUCCESS) et #4 (échec volontaire après succès de la recette distribuée) au SHA `e6d728434df06574e9084adf02ceaefbcb77d6d2`, script `scripts/test-microservices.sh`. Voir [les preuves CI/CD](../04-devops/preuves-cicd-2026-12-10.md). La matrice complète n'est pas revendiquée sans exécution des trois cas restants.

## Démonstration au jury

1. Démarrer l'environnement existant via Docker Compose.
2. Présenter le realm, le client et les rôles dans l'administration Keycloak.
3. Démontrer le catalogue public et le refus des ressources protégées sans authentification.
4. Se connecter avec le compte USER de démonstration : espace personnel autorisé, administration interdite (403).
5. Se connecter avec le compte ADMIN : espace personnel et administration autorisés.
6. Conserver les statuts HTTP et captures anonymisées. Ne jamais publier les jetons ou mots de passe dans les preuves.
7. Expliquer le choix Keycloak et les limites opérationnelles (maintenance, sauvegardes, sécurité, disponibilité) ; Auth0 est une alternative étudiée seulement.

## Exigence de comparaison CESI

Une recette Keycloak seule ne satisfait pas le critère de démonstration comparative de deux technologies. Choisir avec l'équipe une autre paire pertinente et un scénario commun réel, ou obtenir une confirmation explicite du CESI que la comparaison théorique suffit. Les alternatives peuvent notamment porter sur l'orchestration ou un autre composant du prototype. Ne pas lancer un nouveau développement sans validation de la paire retenue.

- [x] Choix Keycloak confirmé par le Lead Dev.
- [x] Auth0 écarté de l'implémentation.
- [x] Preuves partielles USER/ADMIN existantes.
- [ ] Compléter la matrice Keycloak réelle et conserver les captures.
- [ ] Couvrir ou faire valider explicitement l'exigence de démonstration comparative.
- [ ] Clôturer #3 après validation des critères restants.

La décision Keycloak ne constitue pas une certification de production ni une preuve de fonctionnement d'Auth0.

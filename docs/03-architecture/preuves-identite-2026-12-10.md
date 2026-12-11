# FINAL-04C — Résultats de la démonstration comparative (10/12/2026)

Référence : main `02f2f56da2d81d76f44af2cc8c1892ae505e49a3`, [CI post-fusion](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48634541859) SUCCESS, 30 tests automatisés réussis. SonarCloud 94,8 % de couverture nouveau code, deux risques HTTP locaux temporairement acceptés, zéro hotspot/duplication. Triage des autres anomalies #41.

## Matrice observée / déclarée

| Profil | Ressource | Attendu | Keycloak (validation manuelle du Lead Dev) | Auth0 (terminal transmis par le Lead Dev) |
|---|---|---:|---:|---:|
| Anonyme | /account | 401 | 401 | 401 |
| Anonyme | /admin | 401 | 401 | 401 |
| USER | /account | 200 | 200 | 200 |
| USER | /admin | 403 | 403 | 403 |
| ADMIN | /account | 200 | 200 | 200 |
| ADMIN | /admin | 200 | 200 | 200 |

Keycloak 6/6 déclaré par le Lead Dev ; les journaux des trois profils ne sont pas encore archivés ni relus indépendamment. Auth0 6/6 sur le dernier passage, logs transmis ci-dessous. Le SHA est la baseline GitHub vérifiée, pas une mesure indépendante du SHA local à chaque connexion.

## Auth0 : extrait du terminal transmis

```text
auth0 | ADMIN | FAIL
/account : 403 (attendu 200)
/admin : 403 (attendu 200)
auth0 | USER | PASS
/account : 200 (attendu 200)
/admin : 403 (attendu 403)
auth0 | ADMIN | PASS
/account : 200 (attendu 200)
/admin : 200 (attendu 200)
auth0 | ANONYME | PASS
/account : 401 (attendu 401)
/admin : 401 (attendu 401)
```

Le premier échec ADMIN est conservé. Une tentative précédente avait renvoyé invalid_request (accès API par application à configurer), puis 403/403 pour les deux comptes authentifiés. Le tableau de bord a confirmé User-delegated access 2/2, accès client et anonyme 0/2, signature RS256, Enable RBAC et Add Permissions in the Access Token activés. Aucun changement de code d'autorisation entre les essais. L'origine exacte du premier échec ADMIN de la dernière séquence n'est pas isolée.

**Point de vigilance RBAC :** sur la fiche du compte USER, read:account est visible avec Assignment = Direct. Les résultats HTTP démontrent l'autorisation par permissions réelles, mais pas à eux seuls leur héritage exclusif des rôles. Avant clôture #3, vérifier les affectations USER/ADMIN dans les fiches des comptes et les permissions héritées ; si nécessaire retirer uniquement les attributions directes redondantes après vérification des rôles, puis rejouer les six contrôles. Aucun droit additionnel à donner à USER. Ne pas revendiquer une preuve d'héritage non observée.

## Comparaison observée

| Critère | Keycloak | Auth0 |
|---|---|---|
| Exploitation | Conteneur local dédié, realm importé, démarrage Docker | Tenant cloud, paramétrage API, application Native, accès délégué, RBAC |
| Autorisation | realm_access.roles | permissions |
| Intégration | Même client de démonstration PKCE, mêmes ressources HTTP | Même client de démonstration PKCE, mêmes ressources HTTP |
| Reproductibilité | Realm versionné et dépendances Docker/Node | Tenant externe et configuration manuelle ; accès réseau requis |
| Difficultés | Preuve locale à archiver ; HTTP loopback dérogatoire | invalid_request puis 403, résolus au terme de la configuration |
| Coût et durée | Non mesurés | Tenant Development en période d'essai lors de la recette ; gratuité de toutes les fonctionnalités après essai non vérifiée |

Keycloak reste retenu pour le prototype : maîtrise de l'environnement local et de la configuration versionnée, pas de dépendance au tenant externe. Auth0 reste une alternative managée, non intégrée à Collector.shop. Pas de conclusion générale de supériorité ni de mesure de performance/temps inventée.

## Scénario de soutenance (cible : 4 à 5 minutes)

Présenter le contrat commun 401/403/200 et les deux solutions. Exécuter successivement les trois profils Keycloak et Auth0, montrer les mêmes décisions HTTP. Expliquer le mapping rôles/permissions, la signature JWT et PKCE, l'incident de configuration Auth0, les avantages et limites d'exploitation. Conclure par le choix Keycloak.

Restent à conserver : captures/logs Keycloak et Auth0 sans secrets, preuve d'héritage des permissions Auth0 et affectations de rôles, confirmation sécurité Oumou sur les deux risques HTTP acceptés. Tests négatifs JWT déjà automatisés avec fixtures RSA locales ; pas une recette de jetons réels altérés. Ne pas exposer les serveurs locaux ; arrêter les démonstrateurs après usage. Ne pas présenter les six statuts comme une certification de production.

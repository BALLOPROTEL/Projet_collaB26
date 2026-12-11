# FINAL-04C — Démonstration comparative Keycloak / Auth0

**Responsables :** Yvan (architecture), Oumou (sécurité), Seydou (Lead Dev). Suivi #3.

## Objectif et périmètre

La [matrice de comparaison](comparaison-keycloak-auth0.md) retient l'identité comme technologie applicative comparative. Le scénario doit être exécuté réellement avec les deux fournisseurs, pas seulement présenté en slides. Keycloak demeure l'IdP du prototype ; ne pas modifier la configuration de production du prototype, ni ses contrats API. Le démonstrateur sera séparé, exécuté sur le poste de l'équipe avec des comptes fictifs. L'implémentation et la CI sont certifiées ; la recette HTTP des deux fournisseurs a été validée par le Lead Dev. Les preuves et limites sont consignées dans [le bilan de recette](preuves-identite-2026-12-10.md).

## Contrat commun

Deux ressources GET sur le même démonstrateur HTTP : `/account` et `/admin`.

| Identité | /account | /admin |
|---|---:|---:|
| Anonyme | 401 | 401 |
| USER | 200 | 403 |
| ADMIN | 200 | 200 |

Les deux fournisseurs doivent donner les six mêmes résultats. Les refus d'un jeton expiré, altéré, émis par un autre IdP ou pour une autre audience doivent être vérifiés également. L'accès est décidé côté serveur après vérification cryptographique RS256, issuer, audience, expiration et identité. Le client ne décide jamais de son rôle. Ne pas utiliser d'ID token comme jeton d'accès à l'API.

## Architecture de démonstration choisie

- Un client de démonstration public avec Authorization Code + PKCE S256 (state aléatoire, callback loopback strict, aucun secret client). Callback de référence : `http://127.0.0.1:8765/callback`.
- Une API locale commune, écoute loopback seulement, validant les vrais access tokens signés par les deux IdP à l'aide de JWKS ; `jose` est déjà présent dans le projet.
- Keycloak : realm de démonstration séparé, client public, mapper audience explicite, rôles realm USER et ADMIN. Ne pas modifier le realm Collector.shop existant.
- Auth0 : tenant externe dédié ou tenant de test autorisé, API RS256 avec RBAC, application Native publique, autorisations assignées aux utilisateurs via les rôles.
- Audience commune de démonstration : `https://collector-shop.example/identity-demo` (identifiant logique, pas un site à héberger).
- Aucun token, mot de passe, code d'autorisation ou secret ne doit être publié, conservé dans les preuves ou collé dans le chat. Seuls domaines publics, client IDs, résultats HTTP et horodatages peuvent servir à la recette.

Keycloak représente les droits via `realm_access.roles` ; Auth0 via `permissions` attribuées aux rôles. L'adaptateur normalise ces droits en une décision commune : USER ou ADMIN (permission read:account pour Auth0) pour /account, ADMIN (ou read:admin en plus de read:account pour Auth0) pour /admin. Un compte authentifié sans droit reçoit 403. Ne pas confondre rôle, permission et scope. Les comptes USER et ADMIN sont créés dans chaque IdP, pas codés en dur dans l'API.

## A — Préparer Auth0 (action sur le poste de l'équipe)

1. Ouvrir https://manage.auth0.com/ et utiliser un tenant de test autorisé. Si un nouveau tenant est nécessaire, sélectionner une région adaptée à l'équipe et une offre gratuite/de test disponible, sans souscrire une offre payante sans accord. Les conditions commerciales ne sont pas certifiées ici.
2. Applications > APIs > Create API : nom `Collector Identity Demo API`, identifier `https://collector-shop.example/identity-demo`, signature RS256.
3. Dans les paramètres de l'API : Enable RBAC et Add Permissions in the Access Token. Créer les permissions `read:account` et `read:admin`. Vérifier que la politique d'accès utilisateur de l'API autorise l'application de démonstration ; pas de grant machine-to-machine nécessaire.
4. User Management > Roles : créer USER (read:account), ADMIN (read:account et read:admin).
5. User Management > Users : créer deux comptes fictifs dans la connexion de base de données du tenant ; assigner USER au compte standard et ADMIN au compte administrateur. Choisir les mots de passe dans le tableau de bord, sans les partager. S'assurer que la connexion est activée pour le client.
6. Applications > Applications > Create Application : nom `Collector Identity Demo`, type Native. Vérifier que le flux Authorization Code avec PKCE est autorisé et que le client est public (Token Endpoint Authentication Method : None lorsque ce réglage est disponible). Allowed Callback URLs : `http://127.0.0.1:8765/callback`. Ne pas ajouter de wildcard ; cette URL ne convient qu'à une démo locale.
7. Relever uniquement le domaine du tenant et le Client ID. Le démonstrateur utilisera l'issuer HTTPS du tenant, l'audience et le Client ID, jamais un token de Management API ni un client secret. Le client et l'API doivent appartenir au même tenant.

Références fournisseur : [Authorization Code avec PKCE](https://auth0.com/docs/get-started/authentication-and-authorization-flow/authorization-code-flow-with-pkce), [RBAC et permissions dans l'access token](https://support.auth0.com/center/s/article/Adding-RBAC-Permissions-to-Access-Tokens), [permissions des rôles](https://auth0.com/docs/manage-users/access-control/configure-core-rbac/roles/add-permissions-to-roles).

## B — Implémenter et tester le démonstrateur

- [x] Environnement Keycloak de comparaison isolé (realm, client, audience, deux utilisateurs).
- [x] Client PKCE avec callback sécurisé, sans journalisation des tokens.
- [x] API commune et adaptateurs de droits ; vérifier issuer/audience/signature/expiration ; distinguer 401/403.
- [x] Tests unitaires déterministes avec jetons de test signés et cas de refus ; les fixtures ne sont pas une preuve réelle Auth0.
- [x] CI et Quality Gate verts sur le SHA de la PR ; garder la couverture et les contrôles existants.

## C — Recette réelle Keycloak puis Auth0

Pour chaque fournisseur, enregistrer les six statuts HTTP réels, la durée de mise en place, les actions nécessaires dans le tableau de bord, les limites rencontrées et le SHA du démonstrateur. Capturer les réponses anonymisées et le rôle attribué dans l'IdP, sans valeur de JWT, identifiant personnel ou secret.

- [x] Keycloak : 6/6 déclaré par le Lead Dev ; logs/captures à archiver.
- [x] Auth0 : 6/6, logs transmis ; héritage des rôles à vérifier.
- [x] Jetons invalides, expirés, mauvaise audience et issuer croisé refusés dans les tests automatisés (fixtures RSA locales).
- [ ] Tableau final comparatif observé, limites et décision Keycloak justifiée.
- [ ] Captures et scénario court pour le jury ; clôturer #3 seulement après les deux preuves.

La recette Jenkins #3/#4 a déjà démontré USER autorisé et refusé, ADMIN autorisé dans le prototype Keycloak. Elle ne constitue pas la matrice complète de ce démonstrateur et ne prouve rien sur Auth0.


### Décision finale du Lead Dev — 10/12/2026

Après relecture des consignes CESI, p. 2/4 ([source](https://drive.google.com/file/d/13rOPF9HDmj9V7rje1Bh1Ll1_0Rf3Qti7/view)), le Lead Dev confirme la démonstration comparative réelle Keycloak/Auth0. Cette décision supersède l'abandon temporaire d'Auth0. Auth0 ne sera jamais intégré au prototype Collector.shop : uniquement un démonstrateur indépendant, comptes fictifs, aucun secret versionné, aucun abonnement payant sans accord. Keycloak demeure l'unique IdP applicatif. Les résultats ultérieurs figurent dans le bilan de recette.


## Exécution locale — FINAL-04C-C

Lancer depuis Git Bash à la racine du dépôt, après fusion et CI verte. Node >=20, Docker Desktop. Le script utilise la version de jose déjà verrouillée dans le projet ; aucun SDK Auth0 supplémentaire. Le serveur écoute uniquement 127.0.0.1:8765. Le flux utilise des codes PKCE à usage unique, validation state et échange serveur, puis appelle réellement les deux ressources HTTP ; les jetons ne sont ni affichés ni persistés. Le compte choisi dans l'IdP, non le bouton de profil, détermine les autorisations. Un résultat inattendu est marqué FAIL. Les deux providers sont exécutés séparément pour garder un issuer et un ensemble JWKS explicites.

### Keycloak isolé

```bash
npm ci --ignore-scripts
read -rsp 'Mot de passe USER fictif : ' IDENTITY_DEMO_USER_PASSWORD; echo
read -rsp 'Mot de passe ADMIN fictif : ' IDENTITY_DEMO_ADMIN_PASSWORD; echo
export IDENTITY_DEMO_USER_PASSWORD IDENTITY_DEMO_ADMIN_PASSWORD
docker compose -f compose.identity-demo.yaml up -d
# Vérifier le démarrage avant de se connecter
curl -f http://127.0.0.1:8086/realms/collector-identity-demo/.well-known/openid-configuration
npm run identity:demo -- keycloak
```

Ouvrir http://127.0.0.1:8765/ ; cliquer Anonyme, puis Connexion USER (demo-user) puis ADMIN (demo-admin), revenir à la page d'accueil entre les deux. Les mots de passe locaux ne doivent pas être réutilisés ailleurs ; le conteneur de démo reçoit ces deux valeurs par variables d'environnement, accessibles aux administrateurs Docker. Les variables de substitution du realm sont documentées dans https://www.keycloak.org/server/importExport. Après la recette, Ctrl+C pour arrêter le serveur, puis `docker compose -f compose.identity-demo.yaml down` et `unset IDENTITY_DEMO_USER_PASSWORD IDENTITY_DEMO_ADMIN_PASSWORD`. Le realm et le port sont distincts du prototype ; ne pas lancer down sur son compose habituel.

### Auth0

```bash
export AUTH0_DOMAIN='domaine-du-tenant.auth0.com'
export AUTH0_CLIENT_ID='client-id-public-de-l-application-native'
npm run identity:demo -- auth0
```

Même URL locale et mêmes trois profils ; utiliser les comptes fictifs créés dans le tableau de bord. Si Auth0 présente une confirmation de callback loopback, confirmer uniquement la destination 127.0.0.1:8765 (ne pas désactiver la protection). L'application doit autoriser l'API personnalisée et le flux Authorization Code + PKCE, avec RBAC et permissions dans l'access token. Ne pas utiliser le client machine-to-machine de test ni son secret. Le serveur refuse les jetons destinés à une autre audience, émis par un autre issuer, expirés, altérés ou émis pour un autre client. Les tests de ces cas utilisent des fixtures RSA locales : ils prouvent le comportement du vérificateur, pas une connexion réelle Auth0. Le tableau des six statuts par IdP devra être rempli à partir des résultats réels, pas des valeurs attendues.


### Incident CI initial — contrôle Host

Le run 48625493564 du SHA 74e0dee a réussi 29 tests sur 30. Le client fetch de Node normalisait l'en-tête Host, donc le test de refus ne transmettait pas réellement la valeur hostile. Une reproduction locale sous Node 22.16.0 a confirmé : fetch transmet le Host de l'URL (200) ; node:http transmet le Host explicite (400). Le test utilise désormais node:http avec cas nominal, Host inattendu et cible absolue d'une autre origine. La protection serveur reste inchangée. Ajout du callback sans code comme cas négatif. Attendre la nouvelle CI avant de certifier la correction.


## Bilan du 10/12/2026

Voir [les preuves et limites](preuves-identite-2026-12-10.md). Matrice 12/12 selon validation manuelle Keycloak et logs Auth0 transmis. Vérifier les affectations et l'héritage RBAC Auth0, conserver les captures et arrêter les environnements de démonstration. La validation de la dérogation par Oumou reste à consigner.

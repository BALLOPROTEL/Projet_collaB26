# FINAL-04C — Démonstration comparative Keycloak / Auth0

**Responsables :** Yvan (architecture), Oumou (sécurité), Seydou (Lead Dev). Suivi #3.

## Objectif et périmètre

La [matrice de comparaison](comparaison-keycloak-auth0.md) retient l'identité comme technologie applicative comparative. Le scénario doit être exécuté réellement avec les deux fournisseurs, pas seulement présenté en slides. Keycloak demeure l'IdP du prototype ; ne pas modifier la configuration de production du prototype, ni ses contrats API. Le démonstrateur sera séparé, exécuté sur le poste de l'équipe avec des comptes fictifs. L'état de ce document est **préparation**, pas certification.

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

Keycloak représente les droits via `realm_access.roles` ; Auth0 via `permissions` attribuées aux rôles. L'adaptateur normalise ces droits en une décision commune : utilisateur authentifié pour /account, ADMIN (ou permission read:admin attribuée au rôle ADMIN) pour /admin. Ne pas confondre rôle, permission et scope. Les comptes USER et ADMIN sont créés dans chaque IdP, pas codés en dur dans l'API.

## A — Préparer Auth0 (action sur le poste de l'équipe)

1. Ouvrir https://manage.auth0.com/ et utiliser un tenant de test autorisé. Si un nouveau tenant est nécessaire, sélectionner une région adaptée à l'équipe et une offre gratuite/de test disponible, sans souscrire une offre payante sans accord. Les conditions commerciales ne sont pas certifiées ici.
2. Applications > APIs > Create API : nom `Collector Identity Demo API`, identifier `https://collector-shop.example/identity-demo`, signature RS256.
3. Dans les paramètres de l'API : Enable RBAC et Add Permissions in the Access Token. Créer les permissions `read:account` et `read:admin`. Vérifier que la politique d'accès utilisateur de l'API autorise l'application de démonstration ; pas de grant machine-to-machine nécessaire.
4. User Management > Roles : créer USER (read:account), ADMIN (read:account et read:admin).
5. User Management > Users : créer deux comptes fictifs dans la connexion de base de données du tenant ; assigner USER au compte standard et ADMIN au compte administrateur. Choisir les mots de passe dans le tableau de bord, sans les partager. S'assurer que la connexion est activée pour le client.
6. Applications > Applications > Create Application : nom `Collector Identity Demo`, type Native. Vérifier que le flux Authorization Code avec PKCE est autorisé et que le client est public (Token Endpoint Authentication Method : None lorsque ce réglage est disponible). Allowed Callback URLs : `http://127.0.0.1:8765/callback`. Ne pas ajouter de wildcard ; cette URL ne convient qu'à une démo locale.
7. Relever uniquement le domaine du tenant et le Client ID. Le démonstrateur utilisera l'issuer HTTPS du tenant, l'audience et le Client ID, jamais un token de Management API ni un client secret. Le client et l'API doivent appartenir au même tenant.

Références fournisseur : [Authorization Code avec PKCE](https://auth0.com/docs/get-started/authentication-and-authorization-flow/authorization-code-flow-with-pkce), [RBAC et permissions dans l'access token](https://support.auth0.com/center/s/article/Adding-RBAC-Permissions-to-Access-Tokens), [permissions des rôles](https://auth0.com/docs/manage-users/access-control/configure-core-rbac/roles/add-permissions-to-roles).

## B — Implémenter et tester le démonstrateur (à faire)

- [ ] Environnement Keycloak de comparaison isolé (realm, client, audience, deux utilisateurs).
- [ ] Client PKCE avec callback sécurisé, sans journalisation des tokens.
- [ ] API commune et adaptateurs de droits ; vérifier issuer/audience/signature/expiration ; distinguer 401/403.
- [ ] Tests unitaires déterministes avec jetons de test signés et cas de refus ; les fixtures ne sont pas une preuve réelle Auth0.
- [ ] CI et Quality Gate verts sur le SHA de la PR ; garder la couverture et les contrôles existants.

## C — Recette réelle Keycloak puis Auth0

Pour chaque fournisseur, enregistrer les six statuts HTTP réels, la durée de mise en place, les actions nécessaires dans le tableau de bord, les limites rencontrées et le SHA du démonstrateur. Capturer les réponses anonymisées et le rôle attribué dans l'IdP, sans valeur de JWT, identifiant personnel ou secret.

- [ ] Keycloak : 6/6 avec vrais jetons du realm de démo.
- [ ] Auth0 : 6/6 avec vrais jetons du tenant.
- [ ] Jetons invalides, expirés, mauvaise audience et issuer croisé refusés.
- [ ] Tableau final comparatif observé, limites et décision Keycloak justifiée.
- [ ] Captures et scénario court pour le jury ; clôturer #3 seulement après les deux preuves.

La recette Jenkins #3/#4 a déjà démontré USER autorisé et refusé, ADMIN autorisé dans le prototype Keycloak. Elle ne constitue pas la matrice complète de ce démonstrateur et ne prouve rien sur Auth0.


### Décision finale du Lead Dev — 10/12/2026

Après relecture des consignes CESI, p. 2/4 ([source](https://drive.google.com/file/d/13rOPF9HDmj9V7rje1Bh1Ll1_0Rf3Qti7/view)), le Lead Dev confirme la démonstration comparative réelle Keycloak/Auth0. Cette décision supersède l'abandon temporaire d'Auth0. Auth0 ne sera jamais intégré au prototype Collector.shop : uniquement un démonstrateur indépendant, comptes fictifs, aucun secret versionné, aucun abonnement payant sans accord. Keycloak demeure l'unique IdP applicatif. La preuve Auth0 reste à produire.

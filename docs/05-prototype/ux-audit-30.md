# UX-30.1 — Audit visuel et fonctionnel

Baseline : branche `main`, commit `2dc39a445af66ed14e0af07d90e86b892213e280` — 02/12/2026.

## Périmètre observé

- `apps/web/src/main.js` : rendu, session Keycloak, appels API, catalogue, publication et administration.
- `apps/web/src/style.css` : fondation visuelle unique.
- `tests/e2e/collector.spec.js` : parcours public, USER, ADMIN, responsive, focus clavier, photos optionnelles et états catalogue.
- `apps/web/index.html` : métadonnées et point d'entrée.

## Constats prouvés

| ID | Constat | Preuve | Impact |
|---|---|---|---|
| UX30-A01 | La marque reste présentée comme un prototype dans les métadonnées HTML. | `index.html` contenait « Prototype ». | Affaiblit la crédibilité produit. |
| UX30-A02 | Le frontend reste très concentré dans `main.js`. | Rendu HTML, auth, API, catalogue et formulaires dans le même fichier. | Maintenabilité ; refactoring à faire progressivement. |
| UX30-A03 | La navigation et le catalogue existent déjà et sont protégés par E2E. | Tests Playwright sur Catalogue, USER, ADMIN et responsive. | Permet une refonte ciblée avec filet de sécurité. |
| UX30-A04 | Les photos sont optionnelles et doivent rester sans impact quand absentes. | Test E2E dédié avec une photo valide, une absence et une 404. | La carte ne doit jamais réserver un faux espace image. |
| UX30-A05 | L'identité visuelle est cohérente mais encore proche d'une interface de démonstration. | Hero très fonctionnel, cartes simples, blocs USER/ADMIN techniques. | Opportunité de rendre l'ensemble plus éditorial et marchand. |
| UX30-A06 | Les états vide / erreur / chargement sont déjà distingués. | `#catalog-status` et test de retry. | À conserver et raffiner, pas à réinventer. |
| UX30-A07 | Accessibilité de base déjà amorcée. | Focus visible, navigation clavier et responsive testés. | À maintenir pendant tous les lots. |

## Risques à éviter

- casser les sélecteurs E2E et les IDs utilisés par les tests ;
- introduire un framework UI lourd sans besoin ;
- créer de faux filtres, faux avis, faux KPI ou faux badges ;
- réserver un emplacement image lorsqu'aucune photo n'existe ;
- modifier les contrats API ou l'authentification pour une raison purement visuelle ;
- transformer toute la refonte en une seule MR volumineuse.

## Direction retenue

Une esthétique de marketplace de collection plus éditoriale :

- papier chaud + vert profond + accent terre cuite ;
- titres serif et corps sans-serif ;
- grille produit claire ;
- photo dominante uniquement lorsqu'elle existe ;
- carte compacte et complète sans photo ;
- navigation simple ;
- texte produit naturel ;
- très peu d'effets décoratifs ;
- animations discrètes et désactivées via `prefers-reduced-motion`.

## Lot en cours

`UX-30.3 / UX-30.4` : shell produit + catalogue.

Critères de sortie :

- métadonnées débarrassées du mot « Prototype » ;
- identité visuelle plus forte mais sobre ;
- cartes photo/sans photo cohérentes ;
- responsive préservé ;
- tests E2E existants conservés et complétés ;
- pipeline GitLab verte avant fusion.

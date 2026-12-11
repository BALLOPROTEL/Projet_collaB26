# Remédiation npm de l'outillage de couverture — #51

**10/12/2026 — proposition à valider par Sécurité / DevOps.** Refs #22, #41, #51.

Les quatre entrées modérées de npm audit portent sur la chaîne dev-only c8/test-exclude/glob/minimatch, pas quatre CVE indépendantes. Audit production npm à zéro ; ne pas confondre avec l'audit Trivy.

| Composant | Avant | Candidat |
|---|---|---|
| c8 | 10.1.3 | 12.0.0 |
| test-exclude | 7.0.2 | 8.0.0 |
| glob | 10.5.0 | 15.0.3 |
| minimatch de cette chaîne | 9.0.9 / 10.2.6 | 11.0.12 |

Le candidat A (c8 12 seul) ne résout pas la dette. Le candidat B épingle uniquement glob et minimatch de test-exclude dans la chaîne c8, hors plages majeures déclarées par test-exclude. Aucun override global ni dépendance applicative modifiée. Ce contournement est temporaire ; réexaminer à chaque mise à jour amont et le retirer dès qu'une résolution officielle corrigée préserve les preuves.

## Expériences

Brouillon expérimental [#52](https://github.com/BALLOPROTEL/Projet_collaB26/pull/52), ne pas fusionner. Baseline `02f2f56da2d81d76f44af2cc8c1892ae505e49a3`. Workflow sans push automatique ni secret, permissions lecture. Manifestes et locks générés par npm puis transférés avec vérification d'identité des blobs.

| Expérience | CI | Audit complet | Tests / LCOV |
|---|---|---|---|
| A, c8 seul | [48650126665](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48650126665), échec du critère audit | 4 -> 4 | 30 tests, 9 fichiers inchangés |
| B, overrides ciblés | [48650463615](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48650463615), SUCCESS | 4 -> 0 | 30 tests, LCOV identique |
| B, filtres | [48650881805](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48650881805), SUCCESS | 0 | globSync, glob async, shouldInstrument, exclusions et négations PASS |
| Candidat final | [48651063850](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48651063850), SUCCESS | 0 | 30 tests, 9 fichiers, LCOV identique octet pour octet ; filtres PASS |

[Artefact final 16459245856](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48651063850/artifacts/16459245856). Node 20.20.2 / npm 10.8.2, npm ci --ignore-scripts --engine-strict, lint, build et test:coverage verts. Audit --omit=dev à zéro. LCOV avant/après identique ; 619/658 lignes, 228/251 branches, 38/41 fonctions sur le périmètre mesuré. Aucune exclusion ni commande de couverture modifiée. Changements de lock hors entrée racine limités aux dépendances dev.

Blobs npm générés et vérifiés : package.json `444b7337598d49d18ebd35de9e13ad05c8f69473`, package-lock.json `26cabe68454961916abb6a0594c13a5fdb602219`. Ces hashes identifient les fichiers de cette contribution avant fusion éventuelle de PR parallèles.

## Conditions restantes

- CI complète et Quality Gate sur le SHA de la PR ; vérifier audit JSON.
- Vérifier les versions effectives Node/npm dans Jenkins ; le manifeste exige `^20.19.0 || ^22.12.0 || >=23`. La recette prouve Node 20.20.2, pas chaque version admise ni Jenkins. Privilégier une LTS maintenue ; migration Node dans un lot distinct.
- Revue Oumou/Nouhaila des overrides de major et recette Jenkins nominale ; suivi amont. Pas de baisse de seuil ni npm audit fix --force.
- Fusion après autorisation explicite, puis certification main combinée ; ne pas clôturer #51 prématurément.

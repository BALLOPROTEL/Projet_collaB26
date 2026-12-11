# Preuves de certification CI/CD — 10 décembre 2026

## Jenkins : deux exécutions réelles au même SHA

Commit : `e6d728434df06574e9084adf02ceaefbcb77d6d2` (fusion de #42).

| Contrôle | #3 nominal | #4 échec volontaire |
|---|---|---|
| Checkout, Docker Buildx, dépendances, ESLint | PASS | PASS |
| Tests unitaires et LCOV | PASS (24/24) | PASS |
| SonarCloud | PASSED, 18:23:51 | PASSED, 18:31:22 |
| Build applicatif et audit npm HIGH | PASS | PASS |
| Construction Compose | PASS | PASS |
| Recette distribuée, 10 étapes | PASS | PASS |
| Nettoyage réseau/conteneurs | PASS | PASS |
| Intentional failure demo | Ignorée | Échec de npm run ci:demo-failure |
| Résultat final | SUCCESS | FAILURE (attendu) |

Sources locales, accessibles sur le poste de démonstration : [console #3](http://localhost:8083/job/collector-shop/3/console), [étapes #3](http://localhost:8083/job/collector-shop/3/flowGraphTable/), [console #4](http://localhost:8083/job/collector-shop/4/console), [étapes #4](http://localhost:8083/job/collector-shop/4/flowGraphTable/).

Extraits observés dans la console #3 (les lignes intermédiaires ne sont pas reproduites) :

```text
Checking out Revision e6d728434df06574e9084adf02ceaefbcb77d6d2 (refs/remotes/origin/main)
18:23:51.840 INFO  QUALITY GATE STATUS: PASSED
RECETTE MICROSERVICES: PASS
Annonce testée: Recette equipe 20261210-182645
Stage "Intentional failure demo" skipped due to when conditional
Collector.shop Jenkins pipeline succeeded.
Finished: SUCCESS
```

Extraits observés dans la console #4 :

```text
Checking out Revision e6d728434df06574e9084adf02ceaefbcb77d6d2 (refs/remotes/origin/main)
18:31:22.531 INFO  QUALITY GATE STATUS: PASSED
RECETTE MICROSERVICES: PASS
Annonce testée: Recette equipe 20261210-183303
+ npm run ci:demo-failure
DEMO CI FAILURE
ERROR: script returned exit code 1
Finished: FAILURE
```

Les dix étapes de recette ont vérifié santé distribuée, catalogue public, authentification USER, refus ADMIN (403), création/persistance d'annonce, RabbitMQ, projection catalogue, notification et ADMIN/frontend. Le seul shell en échec dans #4 est l'étape volontaire (node 78). Les volumes de données de démonstration sont conservés ; conteneurs et réseau supprimés.

## GitHub Actions

- [Nominal sur e6d7284](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48614303850) : six jobs normaux SUCCESS ; échec volontaire ignoré.
- [Échec volontaire historique](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48557623131) et [retour vert historique](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48559395228), tous deux au SHA b78f0168cdaf89fed3db72e8aeebbe9ee29df6d6. Cette paire précède l'ajout du sixième job SonarCloud ; ne pas la présenter comme une exécution rouge au SHA e6d7284.
- Rejouer la paire GitHub Actions avec six jobs après stabilisation finale, si le jury demande une preuve sur la version finale exacte.

## Limites et conservation

Les extraits ci-dessus sont une transcription sélective des journaux consultés, pas des exports intégraux ni des captures d'écran. Télécharger les deux consoles Jenkins depuis le poste local, conserver les captures des étapes et des résultats sans secrets, et ajouter ces preuves au dossier de soutenance (#20/#6). L'audit npm passe au seuil HIGH mais quatre vulnérabilités modérées ont été signalées ; les risques de dépendances sont suivis dans #22/#41. Jenkins utilise un socket Docker privilégié et ne reproduit pas tous les scans, E2E ou performances du pipeline principal. La preuve pédagogique porte sur le noyau commun et le blocage d'une livraison.

# Registre et matrice des risques — Collector.shop

**Responsable : Oumou — Sécurité | Issue #22 | Version 1.1 | Statut : actualisation soumise à revue**

## 1. Méthode

Analyse initiale de scénarios de risque basée sur l'architecture et le code de `main` (revue du 02/12/2026). Les valeurs ne sont pas des statistiques ni des vulnérabilités confirmées par un scan. Hypothèse : application exposée à des utilisateurs réels ; les fonctionnalités non implémentées sont évaluées en cible.

| Note | Probabilité (P) | Impact (I) |
|---|---|---|
| 1 | Rare | Mineur, localisé |
| 2 | Possible | Perturbation limitée |
| 3 | Probable | Impact important sur un service ou des utilisateurs |
| 4 | Très probable | Impact majeur : données, argent, interruption ou confiance |

**Criticité = P × I.**

| Score | Niveau | Traitement |
|---|---|---|
| 1–3 | 🟢 Faible | Surveiller |
| 4–7 | 🟡 Modéré | Planifier et suivre |
| 8–11 | 🟠 Élevé | Prioritaire ; validation explicite avant livraison |
| 12–16 | 🔴 Critique | Bloquer l'exposition ou la fonctionnalité concernée jusqu'au traitement validé |

## 2. Matrice de criticité

| Probabilité ↓ / Impact → | 1 Faible | 2 Modéré | 3 Important | 4 Critique |
|---|---|---|---|---|
| 4 Très probable | 🟡 4 | 🟠 8 | 🔴 12 | 🔴 16 |
| 3 Probable | 🟢 3 | 🟡 6 | 🟠 9 | 🔴 12 |
| 2 Possible | 🟢 2 | 🟡 4 | 🟡 6 | 🟠 8 |
| 1 Rare | 🟢 1 | 🟢 2 | 🟢 3 | 🟡 4 |

## 3. Registre initial

Les actifs A01–A15 sont détaillés dans [la politique](politique-securite.md). Le score brut est évalué avant les protections cibles ; le risque résiduel indiqué est un objectif conditionnel, pas un score acquis. Aucun risque n'est déclaré clôturé.

| ID | Actif | Scénario | P | I | Score / niveau | Mesure proposée | Responsable |
|---|---|---|---:|---:|---|---|---|
| R01 | A03 | Vol de compte / sessions | 4 | 4 | 16 – Critique | MFA ADMIN, anti-bruteforce, révocation, accès conditionnés | Oumou / Seydou |
| R02 | A15 | Fraude commerciale et annonces dupliquées | 4 | 4 | 16 – Critique | Détection d'anomalies, contrôle humain, historique prix | Roger / Oumou |
| R03 | A01–A08 | Fuite de données personnelles | 3 | 4 | 12 – Critique | Minimisation, TLS, contrôle d'accès, logs expurgés | Oumou / Seydou |
| R04 | A04/A05 | Injection SQL | 3 | 4 | 12 – Critique | Requêtes paramétrées, validation et tests négatifs | Seydou |
| R05 | A01 | XSS via annonces | 3 | 3 | 9 – Élevé | Encodage HTML, CSP, tests navigateur | Seydou |
| R06 | A05 | Accès ou modification d'une annonce d'autrui | 3 | 4 | 12 – Critique | Autorisation objet côté serveur, identifiant stable | Seydou |
| R07 | A15 | Fraude paiement / montant / webhook | 3 | 4 | 12 – Critique | PSP, calcul serveur, signature et idempotence | Roger / Seydou |
| R08 | A11/A12 | Secrets exposés dans Git ou CI | 3 | 4 | 12 – Critique | Gitleaks, coffre/variables protégées, révocation | Oumou / Nouhaila |
| R09 | A01–A06/A14 | Dépendances vulnérables | 3 | 4 | 12 – Critique | npm audit, mises à jour et SBOM | Seydou |
| R10 | A11 | Images Docker vulnérables | 3 | 4 | 12 – Critique | Trivy, images de base maintenues, versions/digests | Nouhaila |
| R11 | A02–A06 | Indisponibilité des services | 3 | 3 | 9 – Élevé | Healthchecks, monitoring, délais, reprise contrôlée | Nouhaila |
| R12 | A07/A08 | Perte de données | 2 | 4 | 8 – Élevé | Sauvegardes chiffrées, restauration testée | Nouhaila |
| R13 | A09 | Accès non autorisé au broker / injection événement | 3 | 4 | 12 – Critique | ACL, réseau privé, TLS, validation messages | Nouhaila / Seydou |
| R14 | A15 | Harcèlement / spam / fuite via chat | 4 | 3 | 12 – Critique | Contrôle participants, blocage, filtrage coordonnées | Roger / Seydou |
| R15 | A15 | Contrefaçons / annonce illicite | 4 | 3 | 12 – Critique | Contrôle avant publication, signalement, recours | Roger |
| R16 | A03/A05 | Élévation de privilège / JWT audience incorrecte | 3 | 4 | 12 – Critique | Audience dédiée, RBAC, tests JWT | Oumou / Seydou |
| R17 | A12 | Compromission CI / runner | 3 | 4 | 12 – Critique | Runner isolé, branches protégées, droits minimum | Nouhaila |
| R18 | A02 | Déni de service | 3 | 4 | 12 – Critique | Rate limiting, timeout, limites taille et quotas | Seydou / Nouhaila |
| R19 | A13 | Mauvaise configuration Kubernetes | 3 | 4 | 12 – Critique | RBAC, NetworkPolicy compatible, scan IaC | Yvan / Nouhaila |
| R20 | A01–A12 | Traçabilité insuffisante | 3 | 3 | 9 – Élevé | Logs corrélés, alertes, accès et rétention | Oumou / Nouhaila |
| R21 | A06 | Notifications détournées ou données excessives | 2 | 3 | 6 – Modéré | Validation destinataire, minimisation, ACL | Seydou |
| R22 | A10 | Cache Redis manipulé / données obsolètes | 3 | 3 | 9 – Élevé | Isolation réseau, ACL, TTL, invalidation | Nouhaila / Seydou |
| R23 | A05/A09 | Annonce enregistrée mais événement perdu ou dupliqué | 3 | 3 | 9 – Élevé | Outbox/rejeu, idempotence, contrôle cohérence | Yvan / Seydou |
| R24 | A03/A11 | Configuration de démonstration exposée (HTTP, start-dev, direct grants, ports) | 4 | 4 | 16 – Critique | Profil production distinct, TLS, secrets, ports privés, direct grants désactivés | Nouhaila / Oumou |

## 4. Plan de traitement et risque résiduel cible

| ID | P cible | I cible | Score cible | Preuve de traitement attendue | Échéance proposée | Statut |
|---|---:|---:|---:|---|---|---|
| R01 | 2 | 4 | 8 | Test 401/403, revue realm | Avant exposition | À valider |
| R02 | 2 | 4 | 8 | Scénarios fraude | Avant activation | À valider |
| R03 | 2 | 4 | 8 | Revue accès et données | Avant exposition | À valider |
| R04 | 1 | 4 | 4 | Tests API / SAST | Avant livraison | À valider |
| R05 | 1 | 3 | 3 | Test XSS inerte | Avant livraison | À valider |
| R06 | 1 | 4 | 4 | Tests deux comptes (routes futures) | Avant activation | À valider |
| R07 | 1 | 4 | 4 | Tests paiement bac à sable | Avant activation | À valider |
| R08 | 1 | 4 | 4 | Rapport Gitleaks expurgé | Avant exposition | À valider |
| R09 | 2 | 4 | 8 | Rapport npm audit | Chaque MR | À valider |
| R10 | 2 | 4 | 8 | Rapport Trivy | Avant livraison | À valider |
| R11 | 2 | 3 | 6 | Test panne / alerte | Avant exposition | À valider |
| R12 | 1 | 4 | 4 | Procès-verbal restauration | Avant exposition | À valider |
| R13 | 1 | 4 | 4 | Test accès interdit | Avant exposition | À valider |
| R14 | 2 | 3 | 6 | Tests isolation chat | Avant activation | À valider |
| R15 | 2 | 3 | 6 | Test modération | Avant activation | À valider |
| R16 | 1 | 4 | 4 | JWT autre client refusé | Avant exposition | À valider |
| R17 | 1 | 4 | 4 | Revue paramètres GitHub et Jenkins | Avant exposition | À valider |
| R18 | 2 | 4 | 8 | Test charge bornée | Avant exposition | À valider |
| R19 | 1 | 4 | 4 | Rapport config et test isolation | Avant Kind | À valider |
| R20 | 1 | 3 | 3 | Test alerte et audit | Avant exposition | À valider |
| R21 | 1 | 3 | 3 | Test destinataire | Avant livraison | À valider |
| R22 | 1 | 3 | 3 | Test cache et accès | Avant exposition | À valider |
| R23 | 2 | 3 | 6 | Test panne broker et rejeu | Avant livraison | À valider |
| R24 | 1 | 4 | 4 | Revue compose/realm et test exposition | Avant exposition | À valider |

Les scores résiduels ne sont recalculés qu'après preuves. Les risques résiduels élevés doivent faire l'objet d'une décision documentée avec le PO et l'équipe ; un risque critique non traité bloque la mise à disposition concernée. Les échéances sont relatives aux jalons et devront être datées lors de la revue.

## 5. Priorités issues de la revue statique historique (02/12/2026)

| Constat | Risques | Action |
|---|---|---|
| Keycloak : mode développement dans Compose, clients de test et direct grants | R01, R24 | Séparer strictement démo et production |
| Listing Service : vérification JWT avec issuer, audience non explicitement configurée | R16 | Configurer audience et tests de rejet |
| Gateway : CORS et corrélation présents, pas de rate limiting explicite dans le fichier inspecté | R18, R20 | Ajouter limites et supervision |
| Catalog/Listing : bases distinctes ; ports de démonstration exposés par Compose | R03, R12, R24 | Restreindre exposition hors démo |
| Listing : INSERT paramétré, puis publication RabbitMQ | R04, R23 | Garder paramétrage ; tester cohérence et rejeu |
| Publication d'annonce immédiate ; contrôle préalable attendu par le cadrage métier | R02, R15 | Prévoir workflow de validation |
| Redis présent dans Compose et client catalogue | R22 | Inventorier, isoler, contrôler la disponibilité |
| Pipeline GitLab : audit npm déjà déclaré | R09, R17 | Vérifier preuves CI, compléter par scans secrets/code/images |

## 6. Suivi

Ouvrir des tickets GitHub pour les remédiations, associer risque, responsable, date, preuve et décision. Réviser à chaque changement significatif, incident, nouveau résultat de scan et avant livraison. Ne pas copier de secrets ou de données personnelles dans les tickets publics.

Sources internes : [architecture](../03-architecture/architecture-technique-microservices.md), [cadrage](../01-product-owner/cadrage-collector-shop.md), [configuration Compose](../../compose.yaml), [CI GitHub Actions](../../.github/workflows/ci.yml), [archive GitLab](../04-devops/demo-gitlab-ci.md).

## 7. Actualisation des 24 risques — 10/12/2026

Baseline : `main@02f2f56da2d81d76f44af2cc8c1892ae505e49a3`, [CI main](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48634541859), [recette PR #45](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48639756222) sur le SHA documentaire distinct. Les scores initiaux et les objectifs résiduels de la section 4 sont conservés sans recalcul : une preuve partielle ne suffit pas à abaisser une cotation. Aucun risque n'est déclaré clos.

| Risque | État actuel / preuve | Action restante |
|---|---|---|
| R01 | Partiel : tests USER/ADMIN et refus JWT ; MFA non démontrée | Sessions, révocation, MFA et anti-bruteforce avant exposition |
| R02 | Cible métier non certifiée | Détection et contrôle humain avant activation |
| R03 | Partiel : contrôles API ; TLS/données réelles non certifiés | Revue accès, rétention, TLS, journaux |
| R04 | Partiel : requêtes paramétrées observées, Semgrep vert | Tests négatifs ciblés |
| R05 | Partiel : SAST et ZAP passif verts hors WARN | Tester rendu hostile inerte et CSP |
| R06 | Cible : autorisation objet sur futures mutations | Tests croisés de deux vendeurs |
| R07 | Cible : paiement non certifié | PSP, intégrité des montants et webhooks en bac à sable |
| R08 | Partiel : Gitleaks snapshot 0 ; pas de scan historique complet | Revue historique, secrets/rotation et stockage |
| R09 | Partiel : npm audit au seuil HIGH vert | Triage des risques modérés et Sonar #41 |
| R10 | Partiel : Trivy HIGH/CRITICAL filtré vert et SBOM ; exceptions | #37 : portée Keycloak, rapport brut, truststore et correctif Guava |
| R11 | Partiel : healthchecks et monitoring de démo | Conserver preuve panne/rétablissement et alertes |
| R12 | Ouvert : restauration non certifiée ici | Sauvegarde/restauration testée |
| R13 | Partiel : recette RabbitMQ ; ACL/TLS non démontrés | Vérifier isolement et accès refusé |
| R14 | Cible : chat complet non certifié | Isolation des participants et signalement |
| R15 | Cible : modération préalable non certifiée | Workflow et refus publication non validée |
| R16 | Ouvert prioritaire : audience absente dans jwtVerify du Listing Service | Audience dédiée + tests mauvais client, issuer et JWT valide |
| R17 | Partiel : main protégé, permissions CI lecture ; Jenkins socket Docker | Revue contrôles obligatoires, agents, accès et versions actions |
| R18 | Partiel : performance smoke ; pas de preuve de rate limiting | Limites et scénario de charge borné |
| R19 | Partiel : Kustomize et Trivy config verts | Vérifier RBAC et isolation effective Kind |
| R20 | Partiel : monitoring et corrélation ; audit sécurité non certifié | Alertes sécurité, logs expurgés, rétention |
| R21 | Partiel : notification dans recette distribuée | Minimisation et contrôle destinataire |
| R22 | Partiel : tests Redis verts | ACL, invalidation et dégradation |
| R23 | Partiel : propagation événement testée | Tests panne, duplication et rejeu |
| R24 | Ouvert : local uniquement ; deux HTTP Accepted sur le démonstrateur | Validation Oumou #45, arrêt après usage, TLS/profil production distinct |

### Registre des écarts transverses

| Écart | Risques | Suivi / échéance |
|---|---|---|
| Exceptions CVE Trivy, portée globale actuelle | R09/R10 | #37/#22, expiration 31/01/2027, pas de prolongation implicite |
| Dérogations HTTP locales SonarCloud | R03/R24 | #41/#45, fin de démonstration, accord Oumou attendu |
| ZAP 10049 : 1 règle, 3 occurrences publiques | R03 ; R22 seulement pour l'analyse distincte du cache Redis | #49/#50 : no-store privé testé en PR, cache photo public conservé ; pas de fuite démontrée ni de preuve de défaut de traçabilité R20. |
| Métriques SonarCloud main divergentes | R09/R17/R20 | #41 : réconcilier analyse et périmètre avant bilan |

Validation attendue : Oumou (sécurité), Nouhaila (CI/exploitation), Yvan (architecture), Roger (risques métier) et Lead Dev. Les cotations et décisions d'acceptation restent à valider collectivement.

## 8. Suivi des remédiations proposées — 11/12/2026

Baseline main inchangée : 02f2f56d. Le registre initial et les scores résiduels cibles des sections 3 et 4 sont conservés sans changement. Les lignes ci-dessous complètent la photographie du 10/12, elles ne ferment aucun risque.

| Risques | Remédiations et preuves en branche | Restant avant clôture |
|---|---|---|
| R03, R05 | #50 cache privé no-store ; #56 rendu DOM sûr ; #58 contrat JSON du Gateway. CI vertes, tests de refus et fixtures inertes. | Certification combinée, analyse main, CSP et revue des données/TLS ; pas d'exploit démontré. |
| R08, R12, R19, R24 | #60 externalise les identifiants PostgreSQL, CI/Kind/monitoring/image Jenkins verts, garde contre écrasement. | Migration et rotation réelles sauvegardées ; restauration testée, historique Git et autres secrets de démo à examiner ; Jenkins réel. |
| R09 | #53 npm audit 0 en branche ; #62/#64 npm ci verrouillé sans scripts, API historique isolée. | Recette consolidée avec lockfile #53, revue overrides temporaires, veille amont. |
| R10 | #62 Trivy filtré sans HIGH/CRITICAL sur images actives ; #64 scan legacy non filtré sans HIGH/CRITICAL. | #37 synchronisation et rapport brut Keycloak ; deux exceptions expirant le 31/01/2027. |
| R11, R17 | #66 HTTPS initial/redirections Jenkins testés ; #67 assertions distribuées et gestion de rejet du démarrage, 32 tests + 8 E2E, CI verte. | Exécution Jenkins réelle, contrôles de protection, isolation des agents ; tests de panne et reprise consolidés. |
| R16 | #48 audience dédiée, signature et expiration, CI/Kind verts. | Fusion, vrai jeton autre audience, configuration realm existant et preuve post-fusion. |
| R20 | Les rapports et leur provenance sont recensés dans controles-devsecops.md. | Vérifier audit/logs corrélés, rétention et alertes de sécurité ; ne pas assimiler le cache HTTP à un défaut de traçabilité. |
| R22 | Recette Redis verte sur les PR concernées. | Isolation, ACL, TTL/invalidation et panne Redis ; #50 ne change pas Redis. |

Le libellé historique R03-R20 du ticket #49 est imprécis : le risque direct du cache privé est R03, R20 concerne la traçabilité. Aucun score n'est recalculé automatiquement à partir de la CI. Tous les autres risques restent soumis aux exigences précédentes, notamment les fonctions métier cibles non certifiées.

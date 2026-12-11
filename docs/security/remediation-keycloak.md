# Remédiation Keycloak — cinq vulnérabilités HIGH

**Responsable : Oumou — Sécurité | Date de revue : 10/12/2026 | Suivi : #22**

## 1. Périmètre et preuves

Cette revue distingue une correction de paquet, un correctif système compensant un signal scanner et une dérogation temporaire. Aucun test d'exploitation n'a été réalisé. Les rapports Trivy et SBOM ont été comparés sur les artefacts GitHub Actions réellement disponibles.

| Référence | Avant | Après (baseline main) |
|---|---|---|
| Commit | `1b98cd588be6243bc8cf62d000d26fa374e00223` | `620638a30d960aaf86c6b59d125406d8f9e08a72` |
| Image de base | Keycloak 26.8.2-3 | Keycloak 26.8.2-4 |
| Pipeline | [48503309863](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48503309863) | [48548193651](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48548193651) — SUCCESS |
| Artefact | [16382270794](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48503309863/artifacts/16382270794) | [16407236626](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48548193651/artifacts/16407236626) |
| Rapport image | 5 HIGH | 0 HIGH/CRITICAL après application de .trivyignore |
| SBOM | collector-keycloak_demo-sbom.json | collector-keycloak_demo-sbom.json |

Les rapports sont des artefacts à durée de conservation limitée. Le rapport après correction est filtré : il ne prouve pas l'absence de vulnérabilité hors dérogations. L'image analysée est `collector-keycloak:demo`, identifiant local de la baseline après correction : `sha256:bb7bd5ca97389782b470ae03b7006368eef36dd20dc9ecec6c25d4e757cdcd03`.

## 2. Registre de traitement

| CVE | Paquet / version avant | Version corrigée ou mesure | État au 10/12 |
|---|---|---|---|
| CVE-2026-119373 | sqlite-libs 3.34.1-11.el9_8 | 3.34.1-12.el9_9 | Corrigée, version attestée par SBOM |
| CVE-2026-119379 | sqlite-libs 3.34.1-11.el9_8 | 3.34.1-12.el9_9 | Corrigée, version attestée par SBOM |
| CVE-2026-119586 | sqlite-libs 3.34.1-11.el9_8 | 3.34.1-12.el9_9 | Corrigée, version attestée par SBOM |
| CVE-2026-102554 | guava 33.6.0-jre | Guava 33.7.2-jre minimum ; image Keycloak officielle compatible à confirmer | Non corrigée ; dérogation existante à valider |
| CVE-2026-91403 | java-21-openjdk-headless 1:21.0.13.1.2-1.2.el9 | ca-certificates 2026.2.92_v9.0.319-90.3.el9_8 présent dans SBOM | Correctif système attesté ; confirmer utilisation du truststore par JVM ; dérogation existante à réévaluer |

### SQLite — trois corrections

Le rapport avant indique exactement `3.34.1-12.el9_9` comme FixedVersion pour les trois CVE. Le SBOM de la baseline après indique cette même version. Le Dockerfile actuel utilise déjà 26.8.2-4, il ne faut donc pas revenir à une version antérieure ni ajouter un gestionnaire de paquets au conteneur. Le nouveau scan non filtré doit confirmer l'absence de ces identifiants.

### Guava — traitement du risque résiduel

Le risque est un déni de service par consommation mémoire lors de la désérialisation Java de données non fiables. La présence de la bibliothèque ne prouve pas qu'un tel chemin soit accessible dans le prototype. L'édition JRE doit être utilisée (le rapport avant indique la variante Android comme FixedVersion, qui n'est pas le bon artefact pour ce runtime). Le correctif éditeur est disponible à partir de 33.7.2. Aucune image Keycloak officielle embarquant cette version n'a été confirmée lors de la revue. Remplacer arbitrairement un JAR interne pourrait rompre la compatibilité Quarkus/Keycloak ; conserver le choix d'équipe de ne pas faire de hot-swap. Suivre la prochaine image officielle et vérifier son SBOM, la recette Keycloak et le scan sans exception avant retrait de la dérogation.

Mesures proposées à vérifier : limiter exposition et accès réseau de Keycloak, éviter extensions et désérialisation de données non fiables, quotas et surveillance mémoire/redémarrages. Aucune preuve d'inexploitabilité n'est revendiquée.

### OpenJDK — analyse éditeur

Red Hat précise que ses RPM OpenJDK RHEL utilisent le magasin système de certificats. La correction est fournie via `ca-certificates` (CVE-2026-114406), et non par un RPM OpenJDK revendiquant CVE-2026-91403. La version installée selon les deux SBOM est `2026.2.92_v9.0.319-90.3.el9_8`, version corrigée RHEL 9. Le rapport initial donne le statut `will_not_fix` pour le RPM Java, ce qui ne signifie pas que le risque est nécessairement non traité. Vérifier la configuration effective du truststore et l'absence de magasin personnalisé réintroduisant les certificats concernés. Documenter comme correction système présente, signal scanner restant à confirmer, et non comme faux positif définitivement démontré.

## 3. Modification apportée par cette contribution

Le pipeline principal `.github/workflows/ci.yml` utilise Trivy 0.77.0. Cette branche :
- conserve un rapport HIGH/CRITICAL **sans** application de .trivyignore pour l'image Keycloak, sous le nom `collector-keycloak_demo-unfiltered-vulnerabilities.json` ;
- applique les dérogations existantes uniquement à `collector-keycloak:demo`, pas aux autres images ;
- conserve le scan filtré bloquant HIGH/CRITICAL existant ; une erreur du scan non filtré ou un rapport manquant bloque aussi le job ;
- n'ajoute aucune nouvelle exception, ne prolonge aucune date, ne modifie pas le Dockerfile déjà mis à jour.

Le scan non filtré utilise exit-code 0 pour collecter les résultats même en présence des CVE ; le scan filtré suivant conserve le contrôle bloquant. Il ne faut pas interpréter le succès du scan de collecte comme absence de CVE. Aucun changement de comportement des tests d'intégration, E2E ou DAST.

## 4. Dérogations existantes et suivi

| CVE | Justification | Responsable proposé | Expiration existante | Validation |
|---|---|---|---|---|
| CVE-2026-102554 | Pas de mise à jour Keycloak compatible confirmée ; risque de déni de service résiduel | Oumou / Nouhaila | 31/01/2027 | Revue et acceptation formelle de l'équipe requises |
| CVE-2026-91403 | Correctif du magasin système présent, signal RPM Java à qualifier | Oumou / Nouhaila | 31/01/2027 | Vérifier truststore, puis retirer ou justifier |

Ne pas renouveler automatiquement. Contrôler à chaque mise à jour Keycloak et avant l'échéance ; retirer les exceptions si les preuves le permettent. Le risque Guava ne doit pas être déclaré clos. Le fichier .trivyignore ne vaut pas preuve d'approbation. Pour production, décision explicite du responsable du risque ; à défaut ne pas livrer une image comportant un risque bloquant non accepté.

## 5. Recette et critères de clôture

1. Vérifier le pipeline de la PR sur son SHA exact.
2. Télécharger l'artefact integration-security-reports, consulter SBOM, rapport non filtré et rapport bloquant.
3. Vérifier l'absence des trois CVE SQLite dans le rapport non filtré et contrôler les versions de ca-certificates et Guava.
4. Vérifier le démarrage de Keycloak, découverte OIDC, connexion USER/ADMIN, refus 401/403 et Playwright via la recette CI existante.
5. Faire valider les dérogations et les mesures de réduction par Sécurité / DevOps.
6. Sur nouvelle image officielle, refaire les scans, retirer les dérogations devenues inutiles et exécuter la recette entière.

La baseline main du 10/12 a un pipeline SUCCESS avec Trivy, tests distribués, API security smoke, Redis, Playwright et ZAP. Il s'agit de preuves de la baseline, pas encore de cette branche. Les résultats du nouveau pipeline restent à consulter dans la PR.

## 6. Références externes (consultées le 10/12/2026)

- [Red Hat CVE-2026-91403](https://access.redhat.com/security/cve/cve-2026-91403)
- [Red Hat CVE-2026-114406](https://access.redhat.com/security/cve/cve-2026-114406)
- [NVD CVE-2026-114406](https://nvd.nist.gov/vuln/detail/CVE-2026-114406)
- [Guava v33.7.2](https://github.com/google/guava/releases/tag/v33.7.2)
- [GitHub Advisory GHSA-xxph-c9ww-hj94](https://github.com/advisories/GHSA-xxph-c9ww-hj94)
- [Keycloak 26.8.2](https://www.keycloak.org/2026/11/keycloak-2682-released)

## 7. Preuves de la CI synchronisée du 11/12/2026

SHA `a8742417405b069bee44b586d173f7797004aed1`, [run 48804158129](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48804158129), [artefact 16534331177](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48804158129/artifacts/16534331177) ZIP relu : 2 HIGH brutes Keycloak (les deux CVE historiques), 0 CRITICAL ; 0 HIGH/CRITICAL après exceptions, et 0 sur chacune des huit autres images sans exceptions. SQLite corrigé confirmé ; Guava 33.6.0-jre et ca-certificates corrigé présents. USER 403, ADMIN 200, absence/invalidité JWT 401 et no-store, 9 tests E2E réussis. ZAP 0 FAIL, 1 WARN sur trois URL publiques (racine, robots.txt, sitemap.xml). Aucun risque accepté par cette vérification.

La nouvelle recette collecte dans `keycloak-truststore.txt` des preuves du conteneur CI démarré : recherche de surcharges explicites du processus Java sans afficher ses arguments/environnement, identité du cacerts RHEL/JRE, comparaison des ancres du TrustManager JSSE par défaut et des éventuels magasins générés par Keycloak. Elle échoue si une surcharge ou une divergence est observée. Le code officiel [TruststoreBuilder](https://github.com/keycloak/keycloak/blob/26.8.2/services/src/main/java/org/keycloak/truststore/TruststoreBuilder.java) montre que Keycloak peut créer un magasin fusionné au démarrage ; ce contrôle n'inspecte pas directement les propriétés JVM modifiées en mémoire ni la liste des certificats spécifiques à la CVE. Un résultat positif serait une preuve complémentaire pour la revue, pas une clôture automatique du risque. Résultat de la nouvelle CI à vérifier.

## 8. Nouveau blocage glibc — 11/12/2026

Le [run 48806021690](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48806021690) sur `0f856ded01e1c93d3640f9a0036775feedcb043f` échoue avant le démarrage de Keycloak. L'[artefact 16532273584](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48806021690/artifacts/16532273584) contient 5 entrées HIGH brutes (3 CVE distinctes), dont 3 entrées HIGH bloquantes de CVE-2026-136270 sur glibc, glibc-common et glibc-langpack-en 2.34-290.el9_9. Les huit autres images restent sans HIGH/CRITICAL. Correctif RHEL 9 2.34-290.el9_9.2 publié le 08/12/2026 : [RHSA-2026:110819](https://access.redhat.com/errata/RHSA-2026:110819). Aucun changement d'exception. Le test truststore n'a pas été exécuté. Le registre Quay n'a pas pu être consulté directement depuis le contexte de revue ; la recette exploratoire indépendante vérifie l'alias stable et deux tags candidats (existence non présumée), enregistre digests, SBOM et scan brut, refuse tout nouveau résultat bloquant. Le pipeline d'intégration principal demeure inchangé et bloquant. Retirer cette recette exploratoire après sélection et certification d'une image officielle corrigée ; si indisponible, évaluer une mise à jour RPM officielle UBI en environnement de test, sans substituer manuellement les bibliothèques ni modifier les données. Ne pas fusionner sur un scan rouge.

## 9. Remédiation glibc par RPM UBI officiels — 11/12/2026

Le [probe 48807662078](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48807662078) confirme : tags 26.8.2-5 et -6 introuvables ; alias 26.8.2 disponible, même glibc vulnérable et trois CVE distinctes. Preuves conservées dans les artefacts du run, recette exploratoire retirée de la branche pour ne pas imposer des jobs voués à l'échec. Pas d'image amont corrigée attestée à cette date.

La variante testée conserve Keycloak 26.8.2-4 et applique une transaction RPM DNF dans une étape UBI9 séparée, sur une copie de la racine amont et avec les dépôts UBI officiels et vérification GPG. Version minimale exigée pour les trois paquets : 2.34-290.el9_9.2. Un contrôle interdit les suppressions de chemins que COPY ne pourrait pas reproduire, et la présence de DNF/microdnf/yum dans la racine finale est refusée. Le runtime conserve l'image amont comme base, son point d'entrée, UID 1000, configuration et import existants. Aucun remplacement manuel de fichier .so ou JAR, aucun changement de volumes ni de données. Inspiration : [documentation Keycloak sur les RPM multi-stage](https://www.keycloak.org/server/containers). Il s'agit d'une image dérivée locale, pas d'une nouvelle image officielle Keycloak. La disponibilité des RPM corrigés dans les dépôts UBI publics et le succès de la transaction doivent être démontrés par CI ; en cas d'échec, ne pas désactiver GPG, ne pas utiliser de dépôts non approuvés et ne pas ajouter d'exception. Le scan brut/filtré, SBOM, truststore et recette intégrale restent requis. Revenir à une image officielle corrigée dès qu'elle est disponible et certifiée.

## 10. Ajustement de la référence UBI — 11/12/2026

Les runs [48809005687](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48809005687) et [48809005863](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48809005863) échouent à la résolution de `registry.access.redhat.com/ubi9/ubi:9` (not found), avant toute transaction RPM. La référence de l'étape de construction est remplacée par `registry.access.redhat.com/ubi9:latest`, alias UBI9 utilisé dans la [documentation officielle Keycloak](https://www.keycloak.org/server/containers) et dans son Dockerfile amont 26.8.2. La résolution effective et le correctif RPM doivent encore être confirmés en CI. Aucun autre changement de Dockerfile, seuil ou dérogation. L'image de construction suit l'alias UBI9 ; il faudra relever son digest et envisager de le fixer après validation. Les contrôles Trivy, truststore et Monitoring restent obligatoires.

## 11. Transaction RPM réussie, correction du contrôle EVR — 11/12/2026

Les runs [48809757964](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48809757964) et [48809757959](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48809757959) confirment le téléchargement de l'UBI9, l'import des clés Red Hat et la transaction DNF des trois paquets glibc vers 2.34-290.el9_9.2. La requête `rpm -q --whatprovides` avec une expression de comparaison échoue après installation ; elle est remplacée par une requête directe de l'EVR installé et la comparaison native `rpm.labelCompare` via les bindings Python RPM du builder DNF. Échec si version inférieure ou requête ambiguë. Les deux références de base sont verrouillées sur les digests observés dans les logs du build (Keycloak b12c63c…, UBI9 b53a088…). Les dépôts RPM restent évolutifs ; le digest des images de base ne garantit pas à lui seul un build bit-à-bit reproductible. Les contrôles de chemins, d'absence de gestionnaire de paquets, Trivy et les recettes restent inchangés. Le résultat de la transaction intermédiaire ne constitue pas encore une certification de l'image finale.

## 12. Réconciliation des liens ELF obsolètes — 11/12/2026

Les runs [48810566731](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48810566731) et [48810566802](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48810566802) confirment les trois EVR `0:2.34-290.el9_9.2` via la comparaison RPM native. La transaction supprime uniquement des entrées sous `usr/lib/.build-id/` (anciens liens ELF et répertoires devenus vides). Le contrôle précédent bloque à juste titre car COPY ne répercute pas les suppressions. Le nouveau contrôle valide strictement le format de chaque chemin supprimé, refuse tout autre chemin, puis répercute les suppressions exactes dans la couche finale via un manifeste monté en lecture seule, sans suppression récursive. Seuls les liens et répertoires vides sont supprimés, et leur absence est contrôlée. UID 1000 restauré avant exécution Keycloak. Ce nettoyage concerne uniquement le système de fichiers de l'image en construction, jamais les volumes applicatifs. La CI doit confirmer l'image finale, le scan brut/filtré, les tests et le truststore ; les exceptions restent inchangées.

## 13. Recette Monitoring verte et diagnostic SAST — 11/12/2026

Le [run Monitoring 48811281174](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48811281174) sur `6c5fb94ae97d7ae588ad28e4b036e382a4cf0d05` confirme les trois EVR corrigés, `Unexpected removed paths: []`, le démarrage Healthy de Keycloak et les 8 scénarios Monitoring PASS (six sondes, Grafana, métriques, incident isolé catalogue, alerte et rétablissement). Artefact 16537835807 disponible. Le [run CI 48811281210](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48811281210) bloque sur Semgrep strict (code 3, 0 findings, 31 règles, 150 fichiers, rapport filtré 16537661231 : error_count=1). Gitleaks et Trivy configuration sans finding. La cause exacte de l'erreur SAST n'est pas conservée par le rapport précédent ; la nouvelle syntaxe Docker RUN --mount est une hypothèse, non une certitude. Remplacement par COPY classique du manifeste non sensible et suppression de ce manifeste dans la couche d'exécution ; mêmes validation et suppressions ciblées, aucun changement des RPM ni du seuil. Le rapport SAST conserve désormais type/code/chemin/positions des erreurs sans messages, extraits de code ni secrets. Mode strict, --error et code de retour conservés. Une nouvelle CI complète et la vérification Trivy de l'image finale restent nécessaires.

## 14. Localisation précise de l'erreur SAST — 11/12/2026

Le [run 48855836248](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48855836248) confirme le blocage Semgrep strict (0 finding, code 3). L'[artefact 16560910777](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48855836248/artifacts/16560910777) a été téléchargé et relu : erreur `PartialParsing`, `infra/keycloak/Dockerfile` ligne 25, colonnes 198–200, dans la validation Python inline des chemins ELF. La simplification RUN --mount ne suffisait donc pas. Extraction du code Python dans `infra/keycloak/validate-removed-paths.py`, copié uniquement dans le builder, même expression régulière et refus des chemins imprévus. Dix tests locaux du script : 3 cas autorisés (manifeste vide, lien, suffixe et répertoire), 7 cas refusés (bibliothèque runtime, traversée, chemin absolu, suffixe invalide, manifeste mixte, ligne vide, casse invalide). Mode strict Semgrep et toutes les règles conservés. [Monitoring 48855836164](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48855836164) SUCCESS sur le SHA précédent, artefact 16560199239. Nouvelle certification de tous les contrôles requise.

## 15. Remédiation glibc confirmée et couverture du validateur — 11/12/2026

[CI 48857365538](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48857365538) sur `d076f1fab64ac91d4cb56156af975875c9bedcc5` : Semgrep strict, Trivy, intégration et performance PASS ; Monitoring 48857365580 PASS. [ZIP 16561707523](https://github.com/BALLOPROTEL/Projet_collaB26/actions/runs/48857365538/artifacts/16561707523) réellement relu : CVE-2026-136270 absente du brut, trois glibc 2.34-290.el9_9.2, 2 HIGH historiques seulement, aucune CRITICAL ; 9 images sans HIGH/CRITICAL après filtrage. Truststore : processus PASS, cacerts RHEL/JRE PASS, 118 ancres JSSE, zéro magasin généré détecté ; ne prouve pas l'absence des certificats spécifiques à CVE-2026-91403. 9 E2E PASS, ZAP 0 FAIL/1 WARN. SonarCloud bloque sur couverture nouveau code 0% (seuil 80%) et note sécurité C (A requis). Détail individuel de l'issue non accessible via le connecteur : suppression préventive de l'entrée chemin arbitraire par stdin, sans changement de regex. Tests unitaires pérennes (3 méthodes, 10 manifestes et import), couverture locale mesurée avec coverage.py 7.13.3 : 10/10 instructions, 2/2 branches, 100%. Rapport Cobertura intégré aux deux pipelines GitHub et Jenkins, sans exclusion ni réduction de seuil. Conteneur de test Python officiel 3.12-slim-bookworm, outil coverage épinglé par SHA256 ; tag de l'image de test non verrouillé par digest, à relever après recette. Aucun secret ni volume hôte transmis au conteneur de test. La recette Docker de couverture et le Quality Gate exact restent à certifier, ainsi que l'exécution Jenkins locale. Validation indépendante des deux risques historiques toujours ouverte.

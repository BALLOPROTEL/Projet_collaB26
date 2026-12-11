# D6-E — Téléchargement HTTPS dans Jenkins (#65)

L'alerte SonarCloud docker:S6506 (AaI8eMS8l0573jfsfKwU) concerne curl -L dans le Dockerfile Jenkins lors du téléchargement de la clé Docker. L'URL initiale est HTTPS, mais le protocole de redirection n'était pas explicitement contraint. Aucun détournement réel n'a été constaté.

Le téléchargement conserve la validation TLS et utilise --proto '=https' et --proto-redir '=https'. Les redirections HTTPS restent autorisées ; les URL HTTP et redirections vers HTTP sont refusées. Aucune option désactivant la validation TLS, aucun changement de clé, de dépôt APT ou de plugins.

La recette image Jenkins inclut une fixture locale : deux serveurs HTTP/HTTPS isolés sur boucle locale du runner, certificat éphémère explicitement approuvé via --cacert, test du curl de l'image construite, redirection HTTPS positive et refus du protocole HTTP initial ou après redirection. Aucun serveur externe supplémentaire, aucun secret réel. La recette relève aussi les versions Node/npm de l'image reconstruite avant la vérification Docker/Buildx/PostgreSQL.

Ces tests ne démontrent pas la version de Jenkins déjà installé chez les membres de l'équipe ni une exécution réelle du pipeline Jenkins. Vérifier la clé historique SonarCloud après fusion et analyse main. Aucun seuil ni exception modifié.

## Correction de la recette initiale

Le premier run 48751986896 a échoué sur la fixture TLS (curl 56, fermeture sans longueur de corps explicite) et le run 48751986865 sur la couverture SonarCloud (script Python de recette classé en source). Le test utilise désormais HTTP/1.1 et Content-Length explicite pour les trois types de réponses ; il est placé dans tests/jenkins, répertoire déjà destiné aux tests dans sonar-cloud.properties. La configuration Sonar, les seuils et les assertions restent inchangés. Nouvelle certification nécessaire.

# FINAL-05-D6-F/G — Fiabilité des assertions et du démarrage (#41)

## D6-F : quatre S7688

Clés AaI8eMSpl0573jfsfKv6, AaI8eMSpl0573jfsfKv7, AaI8eMSpl0573jfsfKv8, AaI8eMSpl0573jfsfKv9. Remplacement des quatre commandes test par [[ ... ]] dans le script Bash de recette. Les quatre conditions, sorties d'erreur, statuts HTTP et exigences de projection/notification ne changent pas. La recette distribuée existante doit rester verte. Le script est aussi modifié dans #50 ; vérifier la combinaison après fusion.

## D6-G : S9383

Clé AaI8eMQrl0573jfsfKvw, boot() sans gestionnaire final de rejet. Les erreurs attendues de réseau et de Keycloak ont déjà des traitements locaux. Ajout d'un catch terminal pour les erreurs inattendues : journalisation, réinitialisation de l'état de session (authentification, identité, rôles, disponibilité), rendu de l'état indisponible. Un échec du rendu lui-même est journalisé sans nouveau rejet non géré. Les deux tests unitaires couvrent ces chemins ; un E2E injecte une exception de fixture avant l'initialisation Keycloak et vérifie le refus d'accès visuel, le diagnostic et l'absence de pageerror. Aucun changement de contrôle d'accès serveur. Ne pas confondre cet état UI avec une révocation de session Keycloak.

La PR #56 modifie le rendu de profil dans le même fichier, dans une autre zone. Vérifier la combinaison avec #50 et #56, les autres PR et les clés historiques après fusion. Pas de modification des règles Sonar, des seuils ni des tests existants. Aucun incident réel démontré.

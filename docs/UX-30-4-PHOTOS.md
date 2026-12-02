# UX-30.4b : photo facultative des annonces

- Le vendeur peut publier une annonce sans photo, ou joindre une image JPG, PNG ou WebP de 10 Mo maximum. Le navigateur crée une vignette WebP (640 px maximum par côté, environ 64 Kio maximum) et n’envoie pas le fichier original.
- `POST /api/listings` accepte le champ JSON facultatif `photo` (WebP en base64, sans préfixe data URI). Le service d’annonces vérifie le format et la taille, enregistre les octets dans sa propre base, et refuse le fichier invalide sans publier l’annonce. Le formulaire permet alors de retirer le fichier et de réessayer.
- L’événement RabbitMQ transmet uniquement `hasPhoto: true`, jamais les octets. L’absence de ce champ reste compatible avec les producteurs existants. La projection ajoute `photoUrl` au catalogue uniquement si une photo existe. L’invalidation Redis reste inchangée.
- `GET /api/listings/:id/photo` sert la vignette WebP, sans connexion, comme le reste de l’annonce publique. Sans photo, la route répond 404 et le catalogue ne réserve pas d’espace.
- La migration est additive et s’applique au démarrage. Aucun effacement de volumes Docker n’est requis.
- Recette : publier une annonce sans fichier puis une avec fichier ; vérifier les cartes en visiteur, et vérifier que le fichier invalide est refusé. Les tests E2E exercent la pile distribuée ; les tests unitaires couvrent la validation du format.

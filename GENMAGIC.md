# Connexion GenMagic

État : code écrit et testé avec un FAUX GenMagic. Aucun appel réel n’a été fait.

## Ajouter la clé chez l’hébergeur
1. Ouvrez votre service, puis la rubrique « Environment », « Variables » ou « Secrets ».
2. Nom : GENMAGIC_API_KEY. Valeur : votre clé (gm_live_...). Cochez « secret » si proposé.
3. Ajoutez ADMIN_TOKEN (long texte aléatoire), DB_FILE et MEDIA_DIR sur un disque persistant.
4. Enregistrez et redéployez. Commande de démarrage : node server.js (Node 22 ou plus).

## En local
Copiez .env.example en .env, remplissez-le, puis :
    node --env-file=.env test-reel.js      (test réel, payant)
    COOKIE_SECURE=false node --env-file=.env server.js
Studio : http://localhost:3000/studio

## Donner des crédits d’essai
    curl -X POST https://VOTRE-DOMAINE/api/admin/credit -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"email":"client@exemple.com","credits":4}'

## À vérifier avec le test réel
- Le modèle google/lyria-4 est disponible sur votre compte.
- Les paroles sont bien chantées (elles sont envoyées dans la description, sans garantie mot pour mot).
- Le format reçu : MP3 ou autre (le serveur garde le format renvoyé, sans conversion).
- Les conditions GenMagic et Google permettent de revendre les chansons.

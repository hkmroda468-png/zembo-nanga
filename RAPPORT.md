# ZEMBO NA NGA : rapport de connexion (24 décembre 2026)

## 1. Connecté
Aucun service externe réel. Rien n’est en ligne avec ce serveur.

## Ce qui est écrit et testé avec un FAUX prestataire
- Comptes clients (mot de passe haché, session protégée).
- Dépôt pawaPay en CDF (RDC : M-Pesa, Airtel, Orange), prix fixés par le serveur.
- Crédits ajoutés seulement après vérification auprès du prestataire, une seule fois.
- Montant ou devise incorrect : paiement mis « REVIEW ».
- Débit de crédits remboursé si la génération échoue.
- Statistiques admin protégées par un jeton.

## 2. Non connecté
- Le site (public/index.html) n’est PAS encore relié à ces routes : pas d’écran de connexion, bouton « Payer » inactif, administration visible de tous.
- pawaPay réel et bac à sable ; autres pays et devises ; cartes, Wave, Afrimoney.
- Moteur musical, clonage, vidéo, e-mails de confirmation, frais, commissions, retraits.
- Sauvegardes, mot de passe oublié, hébergement, domaine.

## 3. Comptes à créer
| Compte | Étapes |
|---|---|
| pawaPay | Ouvrir un compte bac à sable, puis demander la validation marchand. Demander si une entité de RDC et la vente de crédits musicaux sont acceptées, les frais et le règlement. |
| MaishaPay (alternative, et Visa) | Demander compte marchand, frais, documentation et clés de test. |
| ElevenLabs | Abonnement payant, puis clé API. Tester le lingala et le swahili. |
| Mureka (voix clonée) | Accès API direct ou via fal.ai ; vérifier les conditions commerciales et le consentement. |
| Hébergeur + domaine | Node 22 ou plus, disque persistant, HTTPS. |

Pièces souvent demandées (à confirmer par chaque prestataire) : RCCM, identification nationale, numéro d’impôt, pièce d’identité, justificatif du compte de règlement, adresse du site, conditions et confidentialité.

## 4. Clés à fournir
À saisir dans les variables de l’hébergeur, jamais dans une conversation ni dans le site :
PAWAPAY_TOKEN, ADMIN_TOKEN (long et aléatoire), puis les clés musique et voix.
Dans le tableau de bord pawaPay : URL de rappel https://VOTRE-DOMAINE/api/webhooks/pawapay

## 5. Coûts (prix publics relevés dans des sources tierces, à vérifier)
- ElevenLabs Music : environ 0,15 USD par minute (une autre source indique 0,40), abonnement dès 6 USD par mois.
- Clonage Mureka via fal.ai : 5 USD par voix, hors chansons. C’est plus que le prix d’une chanson : facturez le clonage à part.
- pawaPay, hébergement, domaine : non vérifiés, à demander.

## 6. Tests effectués
`node --test test.js` : 1 scénario réussi (connexion refusée sans session, faux webhook, rappels simultanés, montant incorrect, remboursement, accès admin).
Non testé : vrai prestataire, charge, sécurité indépendante.

## 7. Avant le lancement
1. Ouvrir les comptes et obtenir les clés de test.
2. Relier le site au serveur (connexion, paiement, solde) et protéger l’administration.
3. Vérifier les codes réseaux avec /v2/active-conf, puis tester en bac à sable.
4. Brancher la musique, le stockage audio et la voix.
5. Ajouter conditions, confidentialité, sauvegardes, contrôle de sécurité.
6. Héberger, puis faire un petit paiement réel et un remboursement.

## Lancer en local
Node 22+ : `COOKIE_SECURE=false node --env-file=.env server.js` (copier .env.example en .env), puis http://localhost:3000

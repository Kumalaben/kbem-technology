# Configuration de la newsletter KBEM TECHNOLOGY

La fonction Supabase `newsletter` gère les inscriptions publiques, les désabonnements et l'envoi des campagnes depuis l'administration.

## Secrets requis dans Supabase

Dans **Supabase Dashboard → Edge Functions → Secrets**, ajouter :

- `RESEND_API_KEY` : clé API d'envoi créée dans le tableau de bord Resend.
- `NEWSLETTER_FROM` : expéditeur autorisé et vérifié chez Resend, au format `KBEM TECHNOLOGY <newsletter@votre-domaine-verifie.com>`.
- `NEWSLETTER_REPLY_TO` (facultatif) : adresse de réponse surveillée.

Ne jamais placer ces valeurs dans `config.js`, `app.js` ou un autre fichier public.

## Domaine expéditeur

Vérifier le domaine d'envoi dans Resend et publier les enregistrements DNS SPF/DKIM demandés par Resend avant le premier envoi réel. L'adresse utilisée dans `NEWSLETTER_FROM` doit appartenir à ce domaine vérifié.

## Fonctionnement

- Le site public envoie les inscriptions à la fonction Supabase.
- Les abonnés et campagnes sont stockés dans les tables `newsletter_subscribers`, `newsletter_campaigns` et `newsletter_deliveries`.
- Seuls les comptes ayant le rôle administrateur peuvent consulter les abonnés et lancer une campagne.
- Les campagnes sont envoyées par lots de 100 e-mails maximum, avec journalisation des résultats.
- Chaque e-mail contient un lien de désabonnement et les en-têtes List-Unsubscribe.
- Une nouvelle inscription renouvelle le jeton de désabonnement précédent.

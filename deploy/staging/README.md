# Environnement de test

La base, l'API, la version web de l'application et un tunnel Cloudflare, dans Docker, sur un serveur ou un
ordinateur. Le tunnel publie le tout en HTTPS sur un domaine, sans ouvrir de port.

| Adresse                                           | Service                                             |
| ------------------------------------------------- | --------------------------------------------------- |
| `https://<domaine>/`                              | Version web de l'application                        |
| `https://<domaine>/api/`                          | API ; sa documentation est sous `/api/docs`         |
| `/.well-known/apple-app-site-association`         | Application iOS autorisée, si `APPLE_TEAM_ID` est fixé |

Le domaine n'est écrit que dans `.env`. Une passkey ne sert que sur le domaine où elle a été créée : en changer
oblige chacun à récupérer son compte.

Prendre un sous-domaine direct du domaine géré par Cloudflare (`food.example.com`) : son certificat gratuit ne
couvre pas `api.food.example.com`.

## Installation

Il faut Docker avec Compose, et environ 4 Go de mémoire pour construire l'application.

1. Écrire `.env`, avec de nouveaux secrets :

   ```bash title="Écrire .env"
   ./init.sh food.example.com
   ```

2. Dans Cloudflare, créer un tunnel. Copier son jeton dans `TUNNEL_TOKEN`, et lui donner le nom d'hôte
   `food.example.com` vers le service `http://web:80`.
3. Renseigner `SMTP_URL` et `MAIL_FROM`. Avec Cloudflare Email Service, le plan gratuit n'envoie qu'aux adresses
   vérifiées dans le compte.
4. Démarrer :

   ```bash title="Démarrer"
   docker compose up --detach --build
   ```

Relancer cette commande après un `git pull` met à jour l'environnement : les migrations passent avant le
démarrage de l'API, et les données du seed déjà présentes restent en place.

## Application iOS

La version web suffit pour essayer les passkeys sur un téléphone. L'application demande en plus une équipe
Apple, dont l'identifiant va dans `APPLE_TEAM_ID`, et un build qui connaît le domaine :

```bash title="Build iOS, depuis la racine du dépôt"
PASSKEY_DOMAIN=food.example.com EXPO_PUBLIC_API_URL=https://food.example.com/api yarn workspace @food/mobile ios
```

## Limites

- Aucune sauvegarde de la base : l'environnement ne garde rien de précieux.
- `docker compose down --volumes` efface la base. `init.sh` écrit alors de nouveaux secrets, une fois `.env` supprimé.
- La version web ne garde pas la session : recharger la page demande de se reconnecter. Elle n'affiche pas de
  rappels de péremption, et suit le thème du navigateur.

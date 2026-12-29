# Environnement de test

La base, l'API, la version web de l'application et un tunnel Cloudflare, dans Docker, sur un serveur ou un
ordinateur. Le tunnel publie le tout en HTTPS sur un domaine, sans ouvrir de port.

| Adresse                                           | Service                                             |
| ------------------------------------------------- | --------------------------------------------------- |
| `https://<domaine>/`                              | Version web de l'application                        |
| `https://<domaine>/api/`                          | API ; sa documentation est sous `/api/docs`         |
| `/.well-known/apple-app-site-association`         | Application iOS autorisée, si `APPLE_TEAM_ID` est fixé |

Le domaine est un réglage : `.env`, ou `terraform.tfvars`. Une passkey ne sert que sur le domaine où elle a été créée : en changer
oblige chacun à récupérer son compte.

Prendre un sous-domaine direct du domaine géré par Cloudflare (`food.example.com`) : son certificat gratuit ne
couvre pas `api.food.example.com`.

## Sur un serveur, avec Terraform

`terraform/` crée un serveur UpCloud, le tunnel Cloudflare et le sous-domaine. Le serveur a 1 Go de mémoire, trop peu
pour construire l'application : il prend ses images sur Docker Hub.

1. Sur Docker Hub, créer un jeton d'accès en lecture et écriture. Dans les réglages Actions du dépôt GitHub, ajouter
   la variable `DOCKERHUB_USERNAME` et le secret `DOCKERHUB_TOKEN`. Le workflow `Images` publie alors trois images
   publiques à chaque changement de `main`, ou à la demande.
2. Dans Cloudflare, ouvrir l'envoi d'e-mails pour le domaine et vérifier l'adresse des testeurs : le plan gratuit
   n'écrit qu'à elles. Créer deux jetons :

   | Jeton                        | Permissions                                           |
   | ---------------------------- | ----------------------------------------------------- |
   | `CLOUDFLARE_API_TOKEN`       | Compte : Cloudflare Tunnel, Edit. Zone : DNS, Edit     |
   | `cloudflare_email_api_token` | Compte : Email Sending, Edit                          |

3. Dans UpCloud, créer un jeton d'API. Le compte d'essai bloque des ports : il faut un premier versement.
4. Renseigner les variables, puis créer l'environnement :

   ```bash title="Depuis deploy/staging/terraform"
   cp terraform.tfvars.example terraform.tfvars
   export UPCLOUD_TOKEN=… CLOUDFLARE_API_TOKEN=…
   terraform init
   terraform apply
   ```

Le site répond quelques minutes plus tard. Ensuite, le serveur cherche de nouvelles images toutes les dix minutes.

| Besoin                                   | Commande ou réglage                                                 |
| ---------------------------------------- | ------------------------------------------------------------------- |
| Ouvrir une session SSH                   | `ssh_public_key`, à renseigner avant de créer le serveur            |
| Suivre l'installation, sur le serveur    | `cloud-init status --long`, `journalctl --unit food-update`         |
| Repartir d'un serveur et d'une base neufs | `terraform apply -replace=upcloud_server.staging`                  |
| Tout supprimer                           | `terraform destroy`                                                 |

Un changement de `compose.yml`, de `Caddyfile` ou d'une variable écrite sur le serveur remplace aussi celui-ci, avec
une base vide : `terraform plan` l'annonce.

L'état de Terraform contient les secrets. Il reste dans ce dossier, hors de Git. Pour le garder ailleurs, écrire un
`backend.tf`, que Git ignore, vers un [bucket R2](https://developers.cloudflare.com/terraform/advanced-topics/remote-backend/).

## Sur un ordinateur

Il faut Docker avec Compose, et environ 4 Go de mémoire pour construire l'application.

1. Écrire `.env`, avec de nouveaux secrets :

   ```bash title="Écrire .env"
   ./init.sh food.example.com
   ```

2. Dans Cloudflare, créer un tunnel. Copier son jeton dans `TUNNEL_TOKEN`, et lui donner le nom d'hôte
   `food.example.com` vers le service `http://web:80`.
3. Renseigner `MAIL_FROM` et le service d'envoi d'e-mails.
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
- Une migration réécrite dans le dépôt ne passe pas sur une base existante : il faut repartir d'une base vide.
- `docker compose down --volumes` efface la base. `init.sh` écrit alors de nouveaux secrets, une fois `.env` supprimé.
- La version web ne garde pas la session : recharger la page demande de se reconnecter. Elle n'affiche pas de
  rappels de péremption, et suit le thème du navigateur.

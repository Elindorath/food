# Environnement de test

La base, l'API, la version web de l'application et un tunnel Cloudflare, dans Docker, sur un serveur ou un
ordinateur. Le tunnel publie le tout en HTTPS sur un domaine, sans ouvrir de port.

| Adresse                                           | Service                                             |
| ------------------------------------------------- | --------------------------------------------------- |
| `https://<domaine>/`                              | Version web de l'application                        |
| `https://<domaine>/admin/`                        | Administration, pour les comptes d'`ADMIN_EMAILS`   |
| `https://<domaine>/api/`                          | API ; sa documentation est sous `/api/docs`         |
| `/.well-known/apple-app-site-association`         | Application iOS autorisée, si `APPLE_TEAM_ID` est fixé |

Le domaine est un réglage : `.env`, ou `terraform.tfvars`. Une passkey ne sert que sur le domaine où elle a été créée : en changer
oblige chacun à récupérer son compte.

Prendre un sous-domaine direct du domaine géré par Cloudflare (`food.example.com`) : son certificat gratuit ne
couvre pas `api.food.example.com`.

## Sur un serveur, avec Terraform

`terraform/` crée un serveur Scaleway DEV1-S, le tunnel Cloudflare et le sous-domaine. Le serveur n'a qu'une adresse
IPv6, l'IPv4 étant facturée en plus : ses images viennent de Docker Hub, car GitHub ne répond pas en IPv6, et ses
e-mails partent par l'API HTTPS de Cloudflare, car Scaleway ferme les ports SMTP.

1. Sur Docker Hub, créer un jeton d'accès en lecture et écriture. Dans les réglages Actions du dépôt GitHub, ajouter
   la variable `DOCKERHUB_USERNAME` et le secret `DOCKERHUB_TOKEN`. Le workflow `Images` publie alors trois images
   publiques à chaque changement de `main`, ou à la demande.
2. Dans Cloudflare, ouvrir l'envoi d'e-mails pour le domaine et vérifier l'adresse des testeurs : le plan gratuit
   n'écrit qu'à elles. Créer deux jetons :

   | Jeton                        | Permissions                                           |
   | ---------------------------- | ----------------------------------------------------- |
   | `CLOUDFLARE_API_TOKEN`       | Compte : Cloudflare Tunnel, Edit. Zone : DNS, Edit     |
   | `cloudflare_email_api_token` | Compte : Email Sending, Edit                          |

3. Dans Scaleway, créer une clé d'API, et déposer une clé SSH publique pour pouvoir ouvrir une session.
4. Renseigner les variables, puis créer l'environnement :

   ```bash title="Depuis deploy/staging/terraform"
   cp terraform.tfvars.example terraform.tfvars
   export SCW_ACCESS_KEY=… SCW_SECRET_KEY=… SCW_DEFAULT_PROJECT_ID=… CLOUDFLARE_API_TOKEN=…
   terraform init
   terraform apply
   ```

Le site répond quelques minutes plus tard. Ensuite, le serveur cherche de nouvelles images toutes les dix minutes.

| Besoin                                   | Commande ou réglage                                                 |
| ---------------------------------------- | ------------------------------------------------------------------- |
| Ajouter une adresse IPv4                 | `ipv4 = true`, puis `terraform apply`                               |
| Ouvrir une session SSH                   | `ssh_from = "<plage d'adresses>"`, puis `terraform apply`           |
| Suivre l'installation, sur le serveur    | `cloud-init status --long`, `journalctl --unit food-update`         |
| Repartir d'un serveur et d'une base neufs | `terraform apply -replace=scaleway_instance_server.staging`        |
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

## Ouvrir l'administration

1. Créer un compte dans l'application, avec une passkey.
2. Mettre son adresse dans `admin_emails` (`terraform.tfvars`) ou `ADMIN_EMAILS` (`.env`), puis relancer. Avec
   Terraform, le serveur est remplacé et la base vidée : renseigner l'adresse avant de créer le compte.
3. Ouvrir `https://<domaine>/admin/` et se connecter avec la passkey.

## Importer les ingrédients

Le fichier `ingredients.json`, absent du dépôt et des images, se copie sur la machine :

```bash title="Importer les ingrédients"
docker compose run --rm --volume "$PWD/ingredients.json:/tmp/ingredients.json:ro" migrate yarn db:import-ingredients /tmp/ingredients.json
```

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
- La version web ne garde que la session d'un invité : avec un compte, recharger la page demande de se
  reconnecter. Elle n'affiche pas de rappels de péremption, et suit le thème du navigateur.

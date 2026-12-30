# Backend - Food Recipe Application

Backend API pour l'application de recettes de cuisine.

## Stack technique

- **NestJS** avec **Fastify** comme adaptateur HTTP
- **TypeScript**
- **Drizzle ORM** pour la gestion de la base de données
- **PostgreSQL** comme base de données
- **SWC** pour la compilation

## Installation

```bash title="Installation"
# Installer les dépendances avec Yarn 4
yarn install
```

## Configuration

L'application lit sa configuration dans les variables d'environnement, validées au démarrage :
une variable manquante ou invalide l'arrête. `.env.example` les liste toutes.

En local, `.env` les fournit ; `yarn start:dev`, `yarn db:seed` et drizzle-kit le chargent. Une
variable déjà définie dans le shell l'emporte sur le fichier.

```bash title="Configuration locale"
cp .env.example .env
```

Hors du poste de développement, les variables viennent de la plateforme ; aucun `.env` n'est lu. L'environnement
de test est décrit dans `deploy/staging/README.md`.

## Développement

```bash title="Commandes de développement"
# Démarrer en mode développement
yarn start:dev

# Build
yarn build

# Linter
yarn lint
```

## Importer les ingrédients

```bash title="Importer les ingrédients, après le seed"
yarn build
yarn db:import-ingredients ../../nutrition-data/dist/food/ingredients.json
```

Le fichier vient de `yarn export-food`, dans le dépôt privé `nutrition-data`. Il ne doit pas être commité ici : voir la
section « Import des ingrédients » de `DECISIONS.md`. Relancer la commande met à jour les ingrédients déjà importés.

## Structure

```text title="Arborescence"
backend/
├── src/
│   ├── recipes/         # Module recettes
│   ├── tags/            # Module tags
│   ├── ingredients/     # Module ingrédients
│   ├── common/          # Guards, interceptors, decorators
│   ├── db/              # Service Drizzle et schémas
│   └── main.ts          # Point d'entrée
├── drizzle/             # Migrations Drizzle
└── package.json
```

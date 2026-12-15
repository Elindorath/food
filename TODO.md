# TODO

Screens:

- Home:
  - Présente le planning en cours
- Search:
  - Permet de chercher des recettes
- Planning:
  - Présente le calendrier des recettes
- Shopping List:
  - Présente ce qu'il faut acheter
- Inventory:
  - Permet d'éditer ce qu'on a en stock
- Account:
  - Permet d'éditer ses infos de compte

Backend:

- Charger les référentiels en production (DECISIONS.md, « Référentiels ») :
  - Unités, rayons et catégories : migration de données, ou autre mécanisme à choisir ; aujourd'hui seulement dans `yarn db:seed`
  - Catalogue d'ingrédients : choisir une source de valeurs nutritionnelles (colonnes `kcal`, `protein`, `carbs`, `fat`, `fiber` obligatoires)
- Planifier la purge des tables éphémères :
  - Appeler `purgeExpiredRows()` régulièrement pour chaque table `kind:ephemeral` (`backend/src/database/schema/table-kinds/ephemeral.ts`)
  - Choisir le planificateur : `@nestjs/schedule`, une image Postgres avec `pg_cron` (l'image alpine actuelle ne l'a pas), ou un cron externe
  - Alerter sur les lignes de file expirées sans `processed_at`, que la purge garde (`countExpiredPendingRows()`), ou les déplacer dans une table `dead_letters`
- Mode cuisine : remettre à zéro la progression d'une session (`cooking_session`) quand la recette a été enregistrée depuis :
  - À la lecture comme à l'écriture des cases cochées, si `recipe_version` diffère de `recipe.version`, vider `checked_ingredient_ids` et `checked_step_positions`, et reprendre la version courante
  - Les positions d'étapes n'ont de sens que pour une version : la recette réécrit ses étapes en bloc à chaque enregistrement
- SQL que Drizzle ne sait pas exprimer, et qui doit atteindre la base autrement :
  - Extensions (`pgExtension()`, dans `schema/extensions.ts`), clé `WITHOUT OVERLAPS` des tables `kind:temporal`, privilèges de `app_runtime` et `app_readonly` sur chaque table (option `privileges`, ceux de sa catégorie par défaut), fonctions et triggers (`pgFunction()`, `pgTrigger()` : `updated_at`, `reject_created_at_change`, historique en `security definer` avec `search_path` fixé, constraint triggers différés des invariants d'agrégat) : écrits dans des migrations par `drizzle-pg-extended` (paquet du monorepo) dans `db:generate`, vérifiés par `db:drizzle-pg-extended:check`
    - Phase `pre`, avant `drizzle-kit generate` : supprime ce qui a changé ou disparu (avec ce qui en dépend), crée ou met à jour les extensions
    - Phase `post`, après `drizzle-kit generate` : crée ce qui est nouveau, remplace par `CREATE OR REPLACE` les fonctions dont la signature n'a pas changé, supprime les extensions retirées
    - Une extension que demande un index (`gin_trgm_ops`) ou une contrainte `WITHOUT OVERLAPS` (`btree_gist`) doit être déclarée, sinon la génération échoue
  - Commentaires de table `kind:…` : générés par `drizzle-db-comments-generator` dans `db:generate`
  - Rôles `app_migrator`, `app_runtime` et `app_readonly`, propriétaire de la base, privilèges par défaut sur les séquences et réglages des rôles : `docker/postgres/initdb/01-roles.sh`, hors migrations, exécuté seulement sur un volume neuf
  - Locale de la base : ICU `und`, fixée à sa création (`POSTGRES_INITDB_ARGS` dans `docker-compose.yml`). En production : `create database … locale_provider icu icu_locale 'und' template template0`

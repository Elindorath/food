# Décisions d'architecture

## Identifiants proposés par le client

Décidé le 2026-12-08.

### Contexte

L'application mobile crée des objets hors ligne (articles de la liste de courses, éléments d'inventaire) et
les référence aussitôt : un article ajouté hors ligne peut être coché avant toute synchronisation. Les
écritures en attente sont rejouées au retour du réseau, et un rejeu ne doit pas créer de doublon.

### Décision

Le client peut proposer l'identifiant d'un objet à sa création. Cet identifiant devient la clé primaire.
Le serveur fixe les règles et refuse tout identifiant qui ne les respecte pas.

| Règle                         | Comportement                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Périmètre                     | Champ `id` facultatif sur toutes les créations ; l'application mobile le renseigne toujours. |
| Format                        | UUIDv7 (RFC 9562). Tout autre format : 422.                                                                                                           |
| Horodatage                    | Rejeté s'il dépasse l'heure du serveur de plus de 24 h. Un horodatage ancien est accepté : il correspond à un objet créé hors ligne.                  |
| Première création             | 201 avec la ressource.                                                                                                                                 |
| Rejeu (même `id`, même utilisateur) | 200 avec l'état actuel de la ressource, sans comparer le contenu à la requête : l'objet a pu changer depuis sa création.                              |
| `id` déjà pris par un autre utilisateur | 409.                                                                                                                                               |
| `id` absent                   | Le serveur génère un UUIDv7 (`uuidv7()`, natif depuis PostgreSQL 18).                                                                                 |

La 409 porte le code `id-conflict`. Un format invalide est une 422 `validation-failed` qui pointe sur `/id`
(section « Erreurs »).

Dans le contrat OpenAPI, `id` est facultatif (`format: uuid`) dans les schémas de création et obligatoire
dans les schémas de lecture.

### Mise en œuvre

Validation de l'identifiant proposé :

```ts title="Validation de l'identifiant"
import { z } from 'zod';

const MAX_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000;

// The first 48 bits of a UUIDv7 are a Unix timestamp in milliseconds.
const uuidv7Timestamp = (id: string): number => parseInt(id.slice(0, 8) + id.slice(9, 13), 16);

export const clientProvidedId = z
  .uuidv7()
  .refine((id) => uuidv7Timestamp(id) <= Date.now() + MAX_CLOCK_SKEW_MS, {
    message: 'Identifier timestamp is too far in the future',
  });
```

Création idempotente :

```sql title="Création idempotente"
insert into shopping_item (id, user_id, label)
values ($1, $2, $3)
on conflict (id) do nothing
returning *;
```

Une réponse vide signale un identifiant existant : la ligne est relue, renvoyée en 200 si elle appartient au
même utilisateur, refusée en 409 sinon.

Côté application mobile :

- l'identifiant est un UUIDv7 de `uuid`, dont les octets aléatoires viennent de `getRandomValues`
  d'`expo-crypto` par l'option `rng` (`src/services/api/generate-id.ts`) : Hermes ne fournit pas
  `crypto.getRandomValues`, et l'objet global n'est pas modifié ;
- l'identifiant est enregistré dans la mutation persistée avant le premier envoi, pour qu'un rejeu réutilise
  le même.

### Conséquences

- Création hors ligne avec des références immédiatement valides, sans réécriture de la file de mutations.
- Créations idempotentes sans table de clés d'idempotence.
- Clés de cache, clés React et URL stables dès la création.
- Compatible avec les moteurs de synchronisation (Zero, PowerSync), qui attendent des identifiants fournis
  par l'appelant.
- Le serveur maîtrise les règles, pas la génération : la qualité de l'aléa dépend du client, et le format
  est figé dans les binaires installés. Passer à des identifiants préfixés (TypeID) reste possible par
  encodage du même UUID dans la couche API.
- Un UUIDv7 révèle sa date de création.

### Alternatives écartées

- **Identifiants serveur et identifiants temporaires côté client** : réécriture du cache, de la file et des
  références à chaque synchronisation ; objet sans URL stable avant synchronisation.
- **Blocs d'identifiants pré-alloués par le serveur** : endpoint de réservation, table de réservations et
  stock à gérer sur l'appareil, avec un repli à prévoir quand le stock s'épuise hors ligne.
- **Clé interne serveur et identifiant public proposé par le client** : traduction entre les deux
  identifiants sur chaque entrée et chaque sortie.

## Forme des écritures

Décidé le 2026-12-08.

### Contexte

Les écritures faites hors ligne sont rejouées au retour du réseau, parfois des heures plus tard, et
peuvent arriver après des écritures plus récentes faites sur un autre appareil de l'utilisateur. Chaque écriture
doit pouvoir être renvoyée sans effet de plus, aboutir au même état quel que soit l'ordre d'arrivée, et
rester soumise aux règles métier du serveur.

### Décision

Les écritures sont idempotentes par construction. La clé d'idempotence est réservée à ce qui ne peut pas
l'être.

| Catégorie                     | Forme                                                                | Idempotence                                  |
| ----------------------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| Affectation (« mettre X à Y ») | `PUT` ou `PATCH` sur un champ ou une sous-ressource, avec `changedAt` | Par nature ; last-write-wins sur `changedAt` |
| Opération cumulative          | Création d'une ressource événement (`adjustments`) avec identifiant client | Par l'identifiant client                     |
| Commande composite exécutée par le serveur | Méthode custom (AIP-136) avec en-tête `Idempotency-Key`  | Par la clé d'idempotence                     |
| Édition d'un document riche, en ligne | `PATCH` (JSON Merge Patch) avec `If-Match` obligatoire (section « Concurrence et cache ») | Concurrence optimiste : 412 en cas de conflit ; un rejeu déjà appliqué renvoie 200 |
| Suppression                   | `DELETE`, suppression logique                                        | Un rejeu renvoie 204                         |

| Entité              | Écriture                                   | Catégorie                                             |
| ------------------- | ------------------------------------------ | ----------------------------------------------------- |
| Article de liste    | Cocher, décocher les besoins affichés      | Affectation : `PUT /me/shopping-items/{ingredientId}/checked`, un `changedAt` par besoin |
|                     | Retirer, annuler le retrait                | Affectation : `PUT /me/shopping-items/{ingredientId}/removed`, un `changedAt` par besoin |
|                     | Ajouter à la main, changer sa quantité     | Affectation : `PUT /me/shopping-items/{ingredientId}/added` |
| Liste de courses    | Ajouter les manquants d'une recette        | Affectation : `PUT /me/shopping-list/recipe-needs`, un besoin par (ingrédient, recette), un `changedAt` |
|                     | Ranger les articles cochés                 | Création avec identifiant client et affectation : `POST /me/shopping-list/put-away`, un UUIDv7 par lot, un `changedAt` pour les coches |
| Lot du stock        | Ajouter                                    | Création avec identifiant client : `POST /me/stock-items` |
|                     | Compter, déplacer, changer la date         | Affectation : `PATCH` en `application/json`, un `changedAt` pour la quantité et l'unité, un pour l'emplacement, un pour la date |
|                     | Consommer en fin de cuisine, annuler       | Opération cumulative : `POST /me/stock-consumptions` avec identifiant client, annulée par `DELETE` (section « Fin de cuisine ») |
|                     | Retirer                                    | Suppression                                           |
| Basique             | Ajouter, retirer                           | Affectation : `PUT /me/ingredient-preferences/{ingredientId}/staple` |
| Repas planifié      | Ajouter une recette à un créneau           | Création avec identifiant client : `POST /me/meal-plan-entries` |
|                     | Changer de jour, de repas, les portions    | Affectation : `PATCH` en `application/json`, un `changedAt` pour le jour et le repas, un pour les portions |
|                     | Retirer                                    | Suppression                                           |
| Session de cuisine  | Commencer                                  | Création avec identifiant client : `POST /me/cooking-sessions` |
|                     | Cocher, décocher                           | Affectation : `PUT /me/cooking-sessions/{id}/progress`, un `changedAt` pour toutes les cases |
|                     | Terminer                                   | Affectation : `PUT /me/cooking-sessions/{id}/finished` |
|                     | Recommencer                                | Suppression (section « Mode cuisine »)                |
| Ingrédient          | Créer                                      | Création avec identifiant client : `POST /ingredients`, ou l'ingrédient du même nom (section « Création d'ingrédient ») |
| Avis                | Noter, changer, supprimer                  | Affectation : `PUT /me/recipes/{recipeId}/rating`, un `changedAt` pour la note et la remarque (section « Avis ») |
| Recherche récente   | Ajouter                                    | Mise en tête : `POST /me/recent-searches`, sans `changedAt` (section « Recherches récentes ») |
|                     | Retirer                                    | Suppression : `DELETE /me/recent-searches/{query}`    |
| Recette             | Éditer                                     | Document riche                                        |
| Photo               | Envoyer                                    | Création avec identifiant client : `PUT /me/photos/{id}` (section « Photos ») |
| Compte              | Modifier                                   | Document riche                                        |

### Horodatage client

Les affectations portent un `changedAt` fourni par le client. Le serveur le borne et décide.

| Règle                        | Comportement                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| Format                       | RFC 3339 en UTC avec millisecondes. Format invalide : 422 `validation-failed`.                     |
| Plafond                      | Valeur retenue : `min(changedAt, heure du serveur)`. Une horloge en avance ne peut pas l'emporter durablement. |
| Valeur passée                | Acceptée : elle correspond à une écriture faite hors ligne, et perd face à une écriture plus récente. |
| Granularité                  | Un horodatage par champ concurrent (`checked_changed_at`, `label_changed_at`…), ou par groupe de champs qui changent ensemble (`placement_changed_at` : jour et repas d'un repas planifié). |
| Application                  | Seulement si la valeur retenue est strictement plus récente que la valeur stockée. À égalité, la valeur stockée reste. |
| Réponse                      | 200 avec l'état actuel, que l'écriture ait été appliquée ou non ; le client s'y recale.            |
| Écriture née sur le serveur  | Commandes et éditions en ligne : l'horodatage vaut l'heure du serveur.                             |
| Objet supprimé               | La suppression l'emporte : une écriture rejouée ne fait pas revivre l'objet.                       |

```sql title="Écriture d'un horodatage client"
update shopping_item
set checked = $2,
    checked_changed_at = least($3::timestamptz, now())
where id = $1
  and deleted_at is null
  and checked_changed_at < least($3::timestamptz, now());
```

Aucune ligne mise à jour signifie qu'une valeur plus récente est déjà stockée, ou que l'objet est
supprimé : l'état actuel est relu et renvoyé.

### Routage des méthodes custom

Le routeur de Fastify (find-my-way) lit `:` comme un paramètre ; un deux-points littéral s'écrit `::`
(`/name::customVerb` répond à `/name:customVerb`). La transmission de ce chemin par NestJS reste à
vérifier. À défaut, la commande est exposée en sous-chemin :
`POST /me/shopping-lists/{id}/add-recipe-ingredients`.

### Conséquences

- La table des clés d'idempotence ne sert qu'aux commandes composites (section « Clé d'idempotence »).
- Chaque champ en last-write-wins porte sa colonne d'horodatage.
- Les ajustements d'inventaire forment un historique exploitable par le produit.
- Les lectures restent des ressources REST ; un endpoint de push par lot (`POST /mutations`) pourra
  regrouper ces écritures derrière les mêmes handlers.
- Les écritures correspondent aux mutators de Zero et à la file d'upload de PowerSync.

### Alternatives écartées

- **`PATCH` générique pour les données de l'utilisateur** : un rejeu écrase les écritures plus récentes d'un autre
  appareil.
- **Ordre d'arrivée au serveur pour départager** : une écriture faite hors ligne, envoyée en dernier,
  l'emporte sur une écriture plus récente.
- **`Idempotency-Key` sur toutes les écritures** : stockage et en-tête sur chaque appel, là où la forme de
  l'écriture suffit.
- **CRDT** : fusion automatique au détriment des règles métier validées par le serveur.

## Suivi des changements

Décidé le 2026-12-08. Révisé le 2026-12-10.

### Contexte

L'application mobile se synchronise par delta : elle demande ce qui a changé depuis sa dernière
synchronisation. Le delta ne doit rater aucun changement, même quand des transactions se valident dans un
ordre différent de celui où elles ont commencé. Il doit aussi montrer les suppressions, rester limité aux
données de l'appelant et se paginer.

Les colonnes `*_changed_at` des affectations viennent de l'horloge du client et peuvent être dans le passé :
elles départagent les écritures, elles ne servent pas de curseur.

### Décision

Chaque utilisateur porte un compteur de version, incrémenté par toute transaction qui écrit dans ses
données :

```sql title="Incrément de la version de synchronisation"
update "user"
set sync_version = sync_version + 1
where id = $1
returning sync_version;
```

Chaque ligne écrite, suppression logique comprise, reçoit cette `sync_version`. Le verrou sur la ligne
`user` est tenu jusqu'au commit : les écritures d'un même utilisateur se suivent, et leurs versions se
valident dans l'ordre.

Chaque table synchronisée porte `user_id`, `sync_version` et un index `(user_id, sync_version)`, sauf les
composantes, couvertes par leur racine.

Le delta est lu dans une transaction `repeatable read`, pour que la version courante et les lignes viennent
du même instantané :

```sql title="Lecture du delta"
select sync_version from "user" where id = $1;

select * from shopping_item
where user_id = $1 and sync_version > $cursor and sync_version <= $current;
```

### Endpoint

```text title="GET /me/changes"
GET /me/changes?cursor=<opaque>&limit=200
→ 200 { "changes": [{ "type": "SHOPPING_ITEM", "id": "…", "op": "UPSERT" | "DELETE", "data": {…} }],
        "cursor": "<opaque>", "hasMore": true }
→ 410 problem+json { "code": "cursor-expired" }
```

| Règle                      | Comportement                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| Curseur                    | Opaque et chiffré (section « Conventions de ressource ») ; encode la `sync_version` et la position dans cette version, pour qu'une transaction puisse être coupée entre deux pages. |
| Sans curseur               | Renvoie toutes les données de l'utilisateur, paginées ; la version lue au départ borne toutes les pages. |
| Purge                      | Les lignes supprimées depuis plus de 90 jours sont effacées ; l'utilisateur garde la `min_cursor` correspondante. |
| Curseur trop ancien        | En dessous de `min_cursor` : 410 (`cursor-expired`) ; le client se resynchronise sans curseur.        |
| Nouvel appareil            | Commence sans curseur.                                                                                |
| Identité d'une ligne       | `id` = la clé primaire sans `user_id` : l'autre côté d'un lien (`saved_recipe` → la recette).         |
| Composantes                | Dans le `data` de leur racine, jamais seules : elles sont écrites dans la transaction de la racine.   |
| Hors périmètre             | Les recettes ; celles du planning sont préchargées par les lectures REST et mises en cache. Les données du compte (ci-dessous). |

### Données du compte

`user`, `user_settings`, `user_allergen`, `recipe_rating`, `user_recent_search` et `cooking_session`
restent hors du delta. Elles sont lues en REST et servies hors ligne par le cache persisté de TanStack
Query ; leurs écritures passent par la même file et suivent les mêmes formes. Un autre appareil du même
utilisateur les relit au lancement et au retour au premier plan.

### Temps réel

Après le commit, un `NOTIFY` porte `(user_id, sync_version)`, relayé aux clients par SSE ou par
notification push. Le client appelle alors le delta. Un signal perdu est rattrapé au prochain appel, grâce
au curseur.

### Conséquences

- Les écritures d'un même utilisateur sont sérialisées par le verrou sur sa ligne `user`.
- Les suppressions restent en base jusqu'à la purge.
- Le curseur opaque permet de passer à un journal de changements ou à un moteur de synchronisation sans
  changer le contrat client.

### Alternatives écartées

- **`updated_at` ou séquence globale (`bigserial`)** : la valeur est attribuée avant le commit ; une
  transaction validée après la lecture du curseur avec une valeur plus petite n'est jamais vue.
- **Journal de changements (`sync_change`)** : utile pour les webhooks de tiers, l'audit ou les
  suppressions physiques, qui ne sont pas des besoins actuels ; il reposerait sur le même compteur de
  version.
- **Réplication logique** : exige `wal_level=logical` et des slots de réplication ; revient à adopter un
  moteur de synchronisation.
- **Identifiants de transaction (`xid8`)** : évite le verrou par utilisateur, au prix d'une mise en œuvre
  délicate, sans goulet à résoudre à cette échelle.

## Résolution des conflits

Décidé le 2026-12-08.

### Contexte

Les conflits entre écritures concurrentes sur un même champ sont réglés par la forme des écritures :
last-write-wins sur `changedAt` pour les affectations, addition pour les opérations cumulatives, victoire de
la suppression, `If-Match` pour les documents riches. Restent les écritures que le serveur refuse après un
passage hors ligne, les conflits de sens que le last-write-wins ne voit pas, et l'édition hors ligne des
documents riches.

### Écritures refusées

Le client classe chaque réponse à une mutation de sa file :

| Réponse                                                     | Nature                           | Conduite du client                                                         |
| ----------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| Réseau indisponible, 5xx, 408, 429, 409 requête d'origine en cours | Passagère                 | Garde la mutation et réessaie avec backoff                                 |
| 400, 403, 404, 409 `id-conflict`, 410, 422, 428             | Définitive                       | Retire la mutation, annule son effet optimiste, prévient l'utilisateur     |
| 400 `app-version-unsupported`, classée par son `code` avant le statut | Version de l'application retirée | Garde la file, cesse de l'envoyer et affiche l'écran de mise à jour ; la nouvelle version rejoue la file (section « Évolution de l'API ») |
| 401                                                         | Session expirée ou révoquée      | Garde la mutation ; un refresh, puis rejoue. Si le refresh est refusé, écran de connexion : la file repart pour le même compte et est vidée pour un autre (section « Authentification ») |

Quand une création est refusée, les mutations en file qui visent le même identifiant sont retirées avec elle.

Chaque refus définitif propre à l'API est un Problem Details avec un `code` stable (`list-deleted`,
`recipe-deleted`…), dont l'application tire le message affiché ; un refus générique, sans `code`, est
affiché d'après son statut (section « Erreurs »).

### Conflits de sens

| Situation                                         | Règle                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Même article ajouté depuis deux appareils         | Les deux articles sont conservés ; l'application les regroupe à l'affichage par libellé normalisé.       |
| Quantité constatée et ajustements d'inventaire    | Quantité = dernier comptage + somme des ajustements dont `occurredAt` est postérieur à ce comptage.       |
| Somme d'inventaire négative                       | Stockée telle quelle ; l'application affiche 0 et propose un nouveau comptage.                           |
| Recette supprimée encore référencée               | Suppression logique : le repas planifié garde sa référence, la recette s'affiche comme archivée.     |
| Recette modifiée pendant le mode cuisine          | La progression enregistre la version de la recette ; elle repart de zéro si la version a changé.          |

Les ajustements d'inventaire portent un `occurredAt` fourni par le client, plafonné à l'heure du serveur
comme `changedAt`. Un ajustement fait avant un comptage, même synchronisé après, n'est pas compté deux fois.

### Ordre manuel

Tout ordre manuel que l'utilisateur modifie hors ligne sur plusieurs appareils (articles de la liste, rayons,
emplacements de stockage) est en indexation fractionnaire : chaque élément porte une `position`, une clé texte générée
entre ses deux voisins, sans renuméroter les autres éléments. La clé est générée par le client, y compris
hors ligne (paquet `fractional-indexing`), et suit les règles des affectations :
`PUT /me/shopping-items/{id}/position`, avec `position_changed_at`.

Un ordre interne à un document riche (étapes d'une recette) garde des positions entières : il est réécrit
en bloc avec le document, sous `If-Match`.

| Règle        | Comportement                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| Tri          | `order by position, id` : deux clés identiques, générées entre les mêmes voisins, sont départagées par l'identifiant. |
| Collation    | Colonne `position` en `collate "C"` : les clés se comparent octet par octet (`Z` avant `a`). Une collation linguistique classe `Zz`, clé de tête de liste, après `a0`. |
| Validation   | Alphabet de la bibliothèque et longueur bornée ; sinon 422 `validation-failed`.                        |

### Édition hors ligne des documents riches

L'édition d'une recette hors ligne produit un brouillon local qui garde l'ETag de la version de départ. Au
retour du réseau, le brouillon est envoyé avec `If-Match` ; sur 412, l'utilisateur choisit entre sa version
et la version du serveur.

### Ce que voit l'utilisateur

- Conflits réglés par last-write-wins ou par addition : aucune notification, l'état se recale à la
  synchronisation suivante.
- Écritures refusées : un message qui nomme l'objet et la raison.
- 412 sur un brouillon : un choix explicite.

### Conséquences

- Une liste peut contenir des articles en double, que seul l'affichage regroupe.
- Les recettes ne sont jamais effacées physiquement tant qu'elles sont référencées.
- La quantité d'inventaire est calculée à partir du dernier comptage et des ajustements.

### Alternatives écartées

- **Fusion des doublons côté serveur** : un identifiant disparaît, les quantités en texte ne s'additionnent
  pas, et des articles distincts au même libellé seraient fusionnés à tort.
- **Ajustements comptés après le dernier comptage dans l'ordre d'arrivée** : un ajustement fait avant le
  comptage mais synchronisé après serait compté deux fois.
- **Édition de recette réservée au mode en ligne** : impossible d'éditer sans réseau.
- **Positions entières renumérotées** : un déplacement réécrit les positions de tous les éléments suivants
  et entre en conflit avec tout déplacement concurrent.

## Chaîne de contrat

Décidé le 2026-12-08.

### Contexte

L'API sert l'application mobile, puis le web, des tiers et des agents. Le contrat doit avoir une seule
source, d'où découlent la validation des requêtes, le document OpenAPI 3.1 et les clients générés, sans
dupliquer les formes entre DTO, décorateurs et schémas.

### Décision

Les schémas Zod sont la source du contrat.

| Maillon        | Outil                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Validation     | Option `schema` des décorateurs `@Body`, `@Query`, `@Param` de NestJS 12, avec `StandardSchemaValidationPipe` |
| Réponses       | `@ApiResponse({ standardSchema })` ; `StandardSchemaSerializerInterceptor` pour valider et filtrer la sortie |
| Document       | `@nestjs/swagger` 12 en OpenAPI 3.1, schémas convertis par `createSchema` de `zod-openapi`            |
| Clients        | Générés à partir du document                                                                           |

### Mise en œuvre

La construction du document est partagée entre `main.ts` et le script de génération de la CI :

```ts title="src/openapi/document.ts"
import { DocumentBuilder, SwaggerModule, type SwaggerDocumentOptions } from '@nestjs/swagger';
import { createSchema } from 'zod-openapi';

import type { INestApplication } from '@nestjs/common';
import type { $ZodType } from 'zod/v4/core';

const OPENAPI_VERSION = '3.1.0';

// Every schema passed to route decorators is a Zod schema.
const documentOptions: SwaggerDocumentOptions = {
  standardSchemaConverter: (schema, { schemaType }) =>
    createSchema(schema as $ZodType, {
      io: schemaType,
      openapiVersion: OPENAPI_VERSION,
      opts: {
        // Responses may gain fields; clients must ignore unknown properties. Request bodies reject them.
        override: (ctx) => {
          if (schemaType === 'output' && ctx.jsonSchema.additionalProperties === false) delete ctx.jsonSchema.additionalProperties;
        },
      },
    }),
};

export const createOpenApiDocument = (app: INestApplication) =>
  SwaggerModule.createDocument(app, new DocumentBuilder().setOpenAPIVersion(OPENAPI_VERSION).build(), documentOptions);
```

```bash title="Installation de zod-openapi"
yarn workspace @food/backend add zod-openapi
```

- La version passée à `setOpenAPIVersion` et à `createSchema` doit être la même : sans `setOpenAPIVersion`,
  le document s'annonce en 3.0.0.
- `zod-openapi` est une dépendance d'exécution si le document est servi en production.
- Zod émet `additionalProperties: false` sur les objets en sortie : un champ ajouté à une réponse serait
  alors signalé comme cassant. L'override retire ce mot-clé des schémas de réponse ; le serveur continue
  d'y retirer les clés inconnues. Les corps de requête, en `z.strictObject`, le gardent : un champ inconnu
  y est refusé (section « Conventions de ressource »).
- La validation passe par `ProblemValidationPipe`, dérivé de `StandardSchemaValidationPipe`, qui répond
  422 `validation-failed` (section « Erreurs »).
- `StandardSchemaSerializerInterceptor` est global (`{ provide: APP_INTERCEPTOR, useClass:
  StandardSchemaSerializerInterceptor }` dans `AppModule`) ; chaque route donne son schéma de réponse par
  `@SerializeOptions({ schema })`. Les champs non déclarés sont retirés ; une réponse non conforme devient
  une 500 `about:blank`.

### Règles de schéma

| Règle                         | Raison                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| Un schéma par sens dès qu'il contient un `default` ou une transformation (`CreateShoppingItem`, `ShoppingItem`), avec des `id` distincts | Nest convertit chaque usage séparément et fusionne les composants par nom : le dernier converti l'emporte, et un corps de requête serait documenté avec la forme de la réponse. |
| Composants nommés par `.meta({ id })`                    | Référencés en `#/components/schemas/<id>`.                                  |
| Un seul exemple par schéma                               | Nest réécrit `examples` en `example` (le premier) et `const` en `enum`, y compris sur la sortie du convertisseur. |

### Conséquences

- Les tuples sont décrits en `prefixItems`, et une référence facultative en `$ref` direct, sans `allOf`.
- Les autres constructions (nullables, bornes, unions, paramètres) sortent comme avec la conversion native
  de `@nestjs/swagger`.
- `zod-openapi` suit les versions de Zod (`zod ^4.0.0`) à part de NestJS.

### Alternatives écartées

- **Conversion native de `@nestjs/swagger`** : document 3.1 valide, sans dépendance, mais tuples imprécis
  et références facultatives enveloppées dans `allOf`.
- **`zod-nest`** : OpenAPI 3.1 et 3.2 natifs, mais projet créé en mai 2026, un seul mainteneur.
- **`nestjs-zod`** : compatibilité NestJS 12 non déclarée (issue #515 ouverte), post-traitement
  `cleanupOpenApiDoc` obligatoire.
- **Nestia** : part des types TypeScript et non de Zod ; sa transformation `ttsc` ne tourne pas avec le
  build SWC du projet.
- **Schémas d'API générés depuis les tables Drizzle** (`drizzle-zod`, `drizzle-orm/zod`) : le contrat
  suivrait les migrations, exposerait les colonnes internes sauf `omit` explicite, et les colonnes
  personnalisées (`decimal`, Temporal) y sont générées sans type ni validation. Les types de la base
  viennent de Drizzle (`$inferSelect`, `$inferInsert`) ; le passage d'une ligne à une réponse est écrit
  dans les services et vérifié par TypeScript.

## CI de la spec

Décidé le 2026-12-08.

### Contexte

Le document OpenAPI est produit à partir du code. Il doit rester à jour, conforme à des règles de style,
et aucune modification ne doit casser les binaires déjà installés sans être vue. Le dépôt est sur GitHub
et n'a pas encore de CI.

### Décision

| Étape        | Outil                                                     | Échec                                                      |
| ------------ | --------------------------------------------------------- | ---------------------------------------------------------- |
| Génération   | Script du backend, application Nest en mode `preview`     | `backend/openapi.json` commité différent du fichier généré |
| Client       | Kubb, à partir de `backend/openapi.json`                   | `mobile/src/services/api/gen` commité différent du client généré |
| Lint         | Redocly CLI, règles `recommended-strict`                  | Toute erreur ou tout avertissement                         |
| Diff cassant | oasdiff, action `oasdiff/oasdiff-action/breaking`         | Aucun avant la première publication ; `fail-on: ERR` ensuite |

Ces étapes tournent dans GitHub Actions sur chaque pull request. Génération, lint et client forment le
job `openapi:check`, que `yarn openapi:check` lance aussi en local.

### Génération

En mode `preview`, Nest construit le graphe des modules sans instancier les providers : le document est
produit sans base de données. Le code exécuté à l'import d'un module ou dans un `forRoot(...)` tourne quand
même, avec les variables d'environnement qu'il lit.

```ts title="src/openapi/generate.ts"
import { writeFile } from 'node:fs/promises';

import { NestFactory } from '@nestjs/core';
import { FastifyAdapter } from '@nestjs/platform-fastify';

import { AppModule } from '../app.module.ts';
import { createOpenApiDocument } from './document.ts';

const app = await NestFactory.create(AppModule, new FastifyAdapter(), { preview: true, logger: ['error', 'warn'] });
await writeFile(process.argv[2], `${JSON.stringify(createOpenApiDocument(app), null, 2)}\n`);
await app.close();
```

```bash title="yarn openapi:check"
yarn workspace @food/backend build
yarn workspace @food/backend openapi:generate
yarn workspace @food/backend openapi:lint
yarn workspace @food/mobile kubb generate
git add --intent-to-add -- backend/openapi.json mobile/src/services/api/gen
git diff --exit-code -- backend/openapi.json mobile/src/services/api/gen
```

`--intent-to-add` fait apparaître dans le diff les fichiers que Kubb crée ; ceux qu'il supprime y figurent déjà.
La génération ne lit aucune variable d'environnement : le job n'a pas de `.env`.

### Lint

```bash title="Installation de Redocly"
yarn workspace @food/backend add --dev --exact @redocly/cli
```

```yaml title="backend/redocly.yaml"
extends:
  - recommended-strict
```

`redocly lint` sort en 1 sur une erreur et en 0 sur des avertissements seuls ; `recommended-strict` élève
les avertissements en erreurs. Les règles vérifient aussi les exemples contre leurs schémas.

### Diff cassant

```yaml title="Diff cassant en CI"
- uses: actions/checkout@v7
- run: git fetch --depth=1 origin ${{ github.base_ref }}
- uses: oasdiff/oasdiff-action/breaking@v0
  with:
    base: 'origin/${{ github.base_ref }}:backend/openapi.json'
    revision: 'HEAD:backend/openapi.json'
    review: false
```

| Règle                     | Comportement                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Avant la publication      | Le diff commente la pull request sans la bloquer : aucun binaire installé ne dépend encore de l'API.  |
| À la première publication | `fail-on: ERR`.                                                                                       |
| `review: false`           | Sinon l'action envoie la comparaison chiffrée au service oasdiff.                                    |
| Faux positif              | Une ligne datée dans un fichier `--err-ignore` : méthode, chemin et message complet de l'erreur.      |
| Sévérité d'une règle      | Ajustée par `--severity-levels` ; l'ajout d'une valeur d'enum en réponse se règle avec les enums ouverts du client. |

oasdiff se trompe encore sur les compositions qui portent la nullabilité : rendre non nullable une
référence `anyOf: [{ $ref }, { type: null }]` en réponse est signalé comme des valeurs d'enum ajoutées
(oasdiff#1449, ouverte).

### Conséquences

- Toute modification du contrat apparaît dans le diff de la pull request, via `backend/openapi.json`.
- Le client mobile est généré à partir du fichier commité, sans démarrer le backend.
- Les faux positifs d'oasdiff sont tracés dans un fichier versionné.
- Génération, lint et client vérifiés en CI depuis le 2026-12-22 ; le diff cassant n'y tourne pas encore.

### Alternatives écartées

- **Spectral** : support d'OpenAPI 3.2 récent (septembre 2026), le plus lent des linters comparés.
- **vacuum** : compatible avec Spectral et OpenAPI 3.2, mais sans avantage sur Redocly pour un projet Node.
- **openapi-changes** : compare les schémas sans distinguer requête et réponse ; sur 17 changements testés,
  il a manqué une réponse devenue nullable et signalé 4 changements non cassants sur 8.
- **`redocly diff`** : expérimental.
- **Optic** : dépôt archivé.
- **Spec générée en CI sans être commitée** : le diff des pull requests ne montre pas le contrat, et
  oasdiff n'a pas de version de base à comparer.

## Client généré

Décidé le 2026-12-09. Révisé le 2026-12-10.

### Contexte

L'application mobile (Expo, TypeScript 6, TanStack Query 5) consomme l'API à partir de
`backend/openapi.json`. Le client généré doit typer exactement les schémas 3.1 du contrat, rejeter les
réponses 4xx et 5xx pour que TanStack Query voie l'erreur, et typer les enums de réponse comme ouverts :
une valeur ajoutée côté serveur ne doit pas casser les binaires installés.

### Décision

Le client est généré par Kubb : types (`@kubb/plugin-ts`), fonctions fetch (`@kubb/plugin-fetch`) et
`queryOptions` / `mutationOptions` TanStack Query (`@kubb/plugin-react-query`).

Comportements vérifiés avec les versions de la mise en œuvre ci-dessous :

| Exigence                         | Comportement vérifié                                                                                 |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Types                            | Nullables, tuples (`prefixItems`), unions discriminées et littéraux typés exactement.                 |
| Erreurs                          | 404, 422 et 500 rejettent avec `ResponseError`, qui porte `status` et `data` (le corps de la réponse).    |
| Enum ouvert                      | `anyOf: [{ enum }, { type: string }]` est typé `Key \| string & {}` : autocomplétion conservée, cas inconnu à traiter. |

### Mise en œuvre

```bash title="Installation de Kubb"
yarn workspace @food/mobile add --dev --exact kubb@5.41.0 @kubb/adapter-oas@5.41.0 @kubb/plugin-ts@6.0.13 @kubb/plugin-fetch@6.9.0 @kubb/plugin-react-query@5.14.11 @kubb/plugin-client@6.8.0
```

Les paquets Kubb ont des numéros de version indépendants ; ils sont épinglés ensemble.

`kubb` et `@kubb/adapter-oas` épinglent exactement `@kubb/core` et `@kubb/kit` à leur propre version, alors que
les plugins dépendent de `@kubb/kit`, `@kubb/ast` et `@kubb/plugin-client` par des plages `^`, résolues vers
la dernière version publiée. `kubb` et `@kubb/adapter-oas` suivent donc la dernière version de `@kubb/core` :
plus bas, deux `@kubb/core` coexistent et `kubb.config.ts` ne se type plus. Le champ `resolutions` du
`package.json` racine impose donc à `@kubb/ast`, `@kubb/core`, `@kubb/kit` et `@kubb/renderer-jsx` la version de
`kubb` : ils se mettent à jour ensemble. `@kubb/plugin-client`, qui fournit le runtime commité (`.kubb/`), est
une dépendance directe épinglée.

```ts title="mobile/kubb.config.ts"
import { adapterOas } from '@kubb/adapter-oas'
import { pluginFetch } from '@kubb/plugin-fetch'
import { pluginReactQuery } from '@kubb/plugin-react-query'
import { pluginTs } from '@kubb/plugin-ts'
import { defineConfig } from 'kubb/config'

export default defineConfig({
  input: '../backend/openapi.json',
  // `clean` empties the folder first, so a schema removed from the contract leaves no file behind.
  output: { path: './src/services/api/gen', clean: true },
  adapter: adapterOas({ integerType: 'number' }),
  plugins: [pluginTs(), pluginFetch(), pluginReactQuery()],
})
```

```bash title="Génération du client"
yarn workspace @food/mobile kubb generate
```

L'URL de l'API et les en-têtes d'identification de l'application (section « Évolution de l'API ») sont
fixés au démarrage :

```ts title="Configuration du client"
import { client } from './services/api/gen/.kubb/client'

client.setConfig({
  baseURL: apiUrl,
  headers: { 'App-Platform': Platform.OS, 'App-Version': Application.nativeApplicationVersion },
})
```

Un enum de réponse appelé à recevoir de nouvelles valeurs s'écrit côté serveur :

```ts title="Enum ouvert"
const Unit = z.union([z.enum(['g', 'kg', 'ml', 'l', 'unit']), z.string()]).meta({ id: 'Unit' })
```

La règle oasdiff `response-property-enum-value-added` passe en `info` (`--severity-levels`) : oasdiff
signale sinon l'ajout d'une valeur dans ce `anyOf` comme cassant.

### Client commité

Le client généré est commité. La CI échoue sur `yarn workspace @food/mobile kubb generate --check`, qui génère
en mémoire et compare avec les fichiers commités : un contrat, un template, une version de Kubb ou un fichier
édité à la main qui ne correspondent plus le font échouer. Metro trouve les fichiers sans étape de génération
à l'installation, et le diff de la pull request montre l'effet d'un changement de contrat côté client.

`output.clean` est nécessaire : sans lui, ni `kubb generate` ni `--check` ne signalent un fichier resté dans
`gen/` après la disparition de son schéma. `mobile/kubb-lock.json`, le cache de génération, n'est pas commité :
`--check` ne le lit que si la sortie passe par un formateur, un linter ou `postGenerate`.

### Vérifié sous Hermes

Exécutés dans l'application : `listMyRecipesQueryOptions` avec le signal d'annulation de React Query, une
réponse 200, un échec réseau qui mène à l'état d'erreur, et la mutation `createRecipeMutationOptions` en 201
puis en 422. L'erreur de la 422 est une `ResponseError` qui porte `status` et le Problem Details dans `data`,
pointeurs compris.

### Conséquences

- Les écrans consomment `queryOptions` et `mutationOptions` générés ; une erreur porte son statut HTTP et
  le Problem Details de l'API (section « Erreurs »).
- Un `switch` sur un enum ouvert garde une branche par défaut.
- Kubb cherche des mainteneurs (README) : le client commité reste utilisable si le projet s'arrête, et
  un changement de générateur toucherait les imports des écrans.

### Alternatives écartées

- **openapi-typescript + openapi-fetch** : en mode maintenance, et `openapi-typescript` 7.13 déclare
  `typescript ^5.x`.
- **orqc** (`@7nohe/openapi-react-query-codegen`) : rejette avec le corps JSON brut, sans `Error` ni
  statut ; enum ouvert réduit à `string`.
- **Orval** : avec le client fetch par défaut, les 4xx et 5xx arrivent dans TanStack Query comme des
  succès ; `forceSuccessResponse` les rejette mais laisse la réponse enveloppée ; enum ouvert réduit à
  `string`.
- **Hey API** : rejette avec le corps JSON brut, erreur des queries typée `Error` ; enum ouvert réduit à
  `string` ; dernière version stable en juin 2026, toujours en 0.x.
- **openapi-codegen** : tuples générés en `any[]`.
- **OpenAPI Qraft** : repose sur `openapi-typescript` et déclare `typescript ^5.6`.
- **Speakeasy** : hooks TanStack Query réservés à l'offre payante « business ».
- **`x-extensible-enum`** pour les enums ouverts : accepté par oasdiff, mais réduit à `string` par Kubb, Orval et
  Hey API.

## Logs

Décidé le 2026-12-09. Révisé le 2026-12-11.

### Contexte

Le backend n'écrit aucun log structuré. Les logs doivent sortir en JSON sur la sortie standard du
conteneur, porter l'identifiant de la requête jusque dans le code métier, masquer les secrets
(`Authorization`, mots de passe) et garder la stack et la `cause` des erreurs. Les logs de NestJS lui-même
(démarrage, routes, `ExceptionsHandler`) doivent suivre le même format.

### Décision

Les logs passent par pino, branché sur NestJS par `nestjs-pino` et sur les requêtes HTTP par `pino-http`.
Le code applicatif garde le `Logger` de `@nestjs/common`.

| Exigence                 | Comportement vérifié                                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| Logs de NestJS           | Démarrage, routes et `ExceptionHandler` émis par pino dès `NestFactory.create`, qui reçoit le logger.    |
| Identifiant de requête   | `reqId` présent sur chaque log émis pendant la requête, sans le passer au code métier. Identifiant de la trace active, UUID sans trace (section « Observabilité »). |
| Log de requête           | Une ligne par requête : méthode, URL, en-têtes, statut, durée. Niveau `error` pour une réponse 5xx, `info` sinon. Sur une 5xx, l'erreur levée et sa `cause`, rattachées par `ProblemFilter`. |
| Requêtes SQL             | Une ligne `debug` par requête Drizzle, émise avant son exécution : texte SQL et nombre de paramètres, sans leurs valeurs. |
| Connexion perdue         | Une ligne `error` (`DrizzleService`) avec l'erreur de PostgreSQL, sans le client `pg`. Le processus continue ; la requête suivante ouvre une nouvelle connexion. |
| Redaction                | Par chemin exact : `password` ne couvre que le premier niveau, `*.password` le deuxième seulement.       |
| Erreurs                  | `err.stack` conservée, message de la `cause` ajouté au message (`Could not load recipe: connection refused (pg)`). Paramètres des requêtes Drizzle retirés du message, de la stack et de `params`, aussi dans les causes. |
| Développement            | Sortie lisible par `pino-pretty` avec `LOG_FORMAT=pretty`.                                               |
| Échec du démarrage       | Pendant `NestFactory.create` : erreur journalisée en `error` par `ExceptionHandler`. Après (`listen`, `onModuleInit`) : `fatal` `Application failed to start`. Code de sortie 1 dans les deux cas, sortie de `pino-pretty` comprise. |

### Mise en œuvre

```bash title="Installation de pino"
yarn workspace @food/backend add --exact nestjs-pino@5.3.2 pino@10.4.0 pino-http@11.0.0
```

```bash title="Installation de pino-pretty"
yarn workspace @food/backend add --dev --exact pino-pretty@13.2.0
```

```ts title="src/config/config.ts"
export const getConfig = () => ({
  environment: process.env.ENV ?? 'development',
  app: {
    port: parseInt(process.env.PORT ?? '10000'),
    name: 'food',
  },
  database: getDatabaseConfig(),
  log: {
    level: process.env.LOG_LEVEL ?? 'info',
  },
})
```

Les paramètres de pino sont construits par une seule fonction :

```ts title="src/logger/logger-parameters.ts"
const FIRST_SERVER_ERROR_STATUS = 500

export const getLoggerParameters = (config: Config): Params => {
  return {
    pinoHttp: {
      level: config.log.level,
      // Binds only `reqId` to logs emitted during a request; the request itself is logged once, on completion.
      // eslint-disable-next-line unicorn/name-replacements -- pino-http option name.
      quietReqLogger: true,
      redact: ['req.headers.authorization', 'req.headers.cookie', 'password', '*.password'],
      // eslint-disable-next-line unicorn/name-replacements -- pino serializer key.
      serializers: { err: serializeError },
      transport: config.environment === 'development'
        ? { target: 'pino-pretty' }
        : undefined,
      customLogLevel: (_request, response) => {
        return response.statusCode >= FIRST_SERVER_ERROR_STATUS ? 'error' : 'info'
      },
    },
  }
}
```

`nestjs-pino` ne crée qu'une instance `pino-http` par processus, au premier `new PinoLogger(...)`.
`main.ts` la crée avant l'application ; `LoggerModule` la réutilise et ignore ses propres paramètres
`pinoHttp`. Les deux reçoivent donc le résultat de `getLoggerParameters`, calculé depuis `getConfig()`
plutôt que depuis `ConfigService`, qui n'existe pas encore.

```ts title="src/app.module.ts"
const loggerParameters = getLoggerParameters(getConfig())

// dans imports
LoggerModule.forRoot(loggerParameters),
```

```ts title="src/main.ts"
import { generateRequestId } from './logger/request-id.ts'

const loggerParameters = getLoggerParameters(getConfig())

/*
 * Built before the app so that a failure while creating it is logged by pino.
 * LoggerModule reuses the pino instance created here: both must receive the same parameters.
 */
const logger = new Logger(new PinoLogger(loggerParameters), loggerParameters)

const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  new FastifyAdapter({
    // Fastify assigns the request id before Nest middleware runs: pino-http reuses it.
    // eslint-disable-next-line unicorn/name-replacements -- Fastify option name.
    genReqId: generateRequestId,
  }),
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS types its options as a class and expects a literal.
  { logger },
)

try {
  // Pipes, Swagger, app.listen(), logs de démarrage.
} catch (error) {
  // eslint-disable-next-line unicorn/name-replacements -- pino field names.
  logger.fatal({ err: error, msg: 'Application failed to start' })
  // Exits even if a connection is still open; pino transports flush on the `exit` event.
  // eslint-disable-next-line n/no-process-exit, unicorn/no-process-exit -- Startup failure of a server.
  process.exit(1)
}
```

Une erreur pendant `NestFactory.create` est journalisée par l'`ExceptionHandler` de NestJS, qui appelle
ensuite `process.exit(1)`. Une erreur levée après, par `app.listen()` qui lance les `onModuleInit`, est
une promesse rejetée que NestJS n'attrape pas : le `try/catch` la journalise.

`Logger` vient de `nestjs-pino` dans `main.ts`, de `@nestjs/common` partout ailleurs :

```ts title="Journalisation dans un service"
private readonly logger = new Logger(RecipesService.name)

this.logger.log({ msg: 'recipe loaded', recipeId })
```

Les deux `console.log` de `main.ts` passent par `logger.log`.

`pino-http` journalise une 5xx avec l'erreur de `res.err`, et crée sinon une erreur générique
(`failed with status code 500`). `ProblemFilter` y rattache l'exception (section « Erreurs ») : une 5xx
donne une seule ligne, celle de la requête. `LoggerErrorInterceptor` de `nestjs-pino` ferait de même sans
voir les erreurs des guards, et remplirait `res.err` aussi pour les 4xx, journalisées alors comme
`request errored`.

Les requêtes SQL passent par le `Logger` de NestJS, qui leur ajoute le `reqId` :

```ts title="src/database/drizzle-logger.ts"
import { Logger } from '@nestjs/common'

import type { Logger as QueryLogger } from 'drizzle-orm/logger'

// Parameters stay out of the logs: they can hold personal data.
export class DrizzleLogger implements QueryLogger {

  private readonly logger = new Logger('Drizzle')

  public logQuery(query: string, parameters: unknown[]) {
    // eslint-disable-next-line unicorn/name-replacements -- pino reads the log message from `msg`.
    this.logger.debug({ msg: 'query', parameterCount: parameters.length, query })
  }

}
```

```ts title="src/database/drizzle.service.ts"
this.database = drizzle(this.pool, {
  casing: 'snake_case',
  logger: new DrizzleLogger(),
  schema: schemaTables,
})
```

Le pool `pg` émet sur `error` l'erreur d'une connexion inactive coupée (redémarrage de PostgreSQL,
`pg_terminate_backend`), après l'avoir retirée du pool. Sans écouteur, Node arrête le processus. `pg`
attache le client à l'erreur ; il est retiré avant le log, qui contiendrait sinon le socket et la clé
d'annulation de la connexion :

```ts title="src/database/drizzle.service.ts"
private readonly logIdleClientError = (error: Error) => {
  // `pg` attaches the client, with its socket and cancel key, to the error.
  Reflect.deleteProperty(error, 'client')
  this.logger.error(error)
}

this.pool.on('error', this.logIdleClientError)

// onModuleDestroy
await this.pool.end()
this.pool.off('error', this.logIdleClientError)
```

`DrizzleQueryError` porte les paramètres de la requête dans `params` et dans une ligne `params: …` de son
message, donc de sa stack et du message de toute erreur qu'elle cause. `redact` masque des chemins, pas un
morceau de texte. Le sérialiseur `err`, appliqué à la ligne de requête de `pino-http` comme à
`Logger.error`, retire cette ligne et `params`. Il reçoit l'erreur déjà sérialisée par pino, et l'erreur
d'origine dans `raw` :

```ts title="src/logger/serialize-error.ts"
// Query parameters stay out of the logs: they can hold personal data.
export const serializeError = (serialized: SerializedError): SerializedError => {
  // DrizzleQueryError appends this line to its message, hence to the stack and to the messages of the errors it causes.
  const parameterLines = causeChain(serialized.raw)
    .filter((error) => {
      return error instanceof DrizzleQueryError
    })
    .map((error) => {
      return `\nparams: ${String(error.params)}`
    })

  let { message, stack } = serialized

  for (const line of parameterLines) {
    message = message.replaceAll(line, '')
    stack = stack.replaceAll(line, '')
  }

  const result: SerializedError = { ...serialized, message, stack }

  if (serialized.raw instanceof DrizzleQueryError) {
    delete result.params
  }

  return result
}

function* causeChain(error: unknown) {
  // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- ES2026 method, unknown to the rule.
  for (let current = error; Error.isError(current); { cause: current } = current) {
    yield current
  }
}
```

### À vérifier

- Une erreur journalisée sans message (`this.logger.error(error)`) donne à pino son message brut comme
  `msg`, que le sérialiseur ne voit pas : une `DrizzleQueryError` journalisée ainsi y laisserait ses
  paramètres. Aucun code ne le fait aujourd'hui ; la ligne de requête de `pino-http` a pour `msg`
  `request errored`.

### Conséquences

- Fastify utilise déjà pino : une seule bibliothèque de logs dans le processus.
- Le code métier ne dépend pas de pino ; changer de logger ne touche que `main.ts`, `app.module.ts` et
  `logger-parameters.ts`.
- Le logger créé avant l'application repose sur un comportement de `nestjs-pino` 5.3.2 que son README ne
  documente pas : la première construction de `PinoLogger` fixe l'instance `pino-http` de tout le processus
  (`ensureRootLogger`). À revérifier à chaque montée de version.
- Des paramètres pino invalides (`LOG_LEVEL` inconnu) font échouer `new PinoLogger(...)` avant que le logger
  existe : Node affiche l'erreur en texte brut et quitte avec le code 1.
- Un champ sensible imbriqué plus profondément que le deuxième niveau doit être ajouté à `redact` : un oubli
  le laisse en clair.
- Le contexte par requête a un coût : sur une route sans accès à la base, 37 600 req/s contre 53 200 pour
  `ConsoleLogger` sans corrélation et 91 400 sans log. Une route qui interroge PostgreSQL ne le voit pas.
- `@opentelemetry/instrumentation-pino` ajoute les identifiants de trace aux logs (section
  « Observabilité »).

### Alternatives écartées

- **`ConsoleLogger` de NestJS (`json: true`)** : aucune corrélation entre les logs d'une même requête, aucune
  redaction ; objets imbriqués sous `message`.
- **`ConsoleLogger({ json: true })` passé à `NestFactory.create` pour les échecs de création** : sortie JSON,
  mais pas au format de pino (`level` en chaîne, `timestamp`, `message`).
- **winston (`nest-winston`)** : erreurs sérialisées en `error: {}` avec la stack en tableau, `cause` perdue ;
  aucune redaction intégrée ; débit brut trois fois inférieur à pino.
- **LogTape** : aucune intégration NestJS, un adaptateur `LoggerService` est à écrire. `@logtape/fastify`,
  branché sur l'adaptateur Fastify de NestJS, écrit les objets `req` et `res` bruts et laisse passer le jeton
  `Bearer` par `rawHeaders` ; `redactByField` retire la stack des erreurs.
- **evlog** : un événement par requête rempli par `useLogger().set()`, sans remplacer le logger de NestJS,
  dont les logs gardent un autre format. `redact` passé à `EvlogModule.forRoot` ne masque pas la sortie
  console. Créé en janvier 2026, un seul mainteneur.
- **Ogma** : `@ogma/nestjs-module` 5.5.2 déclare `@nestjs/common` jusqu'à `^11.0.0`.
- **Logger natif de Node** : la PR qui l'ajoutait (nodejs/node#60468) a été fermée sans fusion.

## Erreurs

Décidé le 2026-12-09. Révisé le 2026-12-10.

### Contexte

Une erreur peut venir de Fastify (JSON illisible, corps trop gros, type de contenu refusé), de la
validation, d'une règle métier ou d'une panne. Toutes doivent avoir la même forme. Elle est lue par
l'application mobile, qui affiche un message et classe la mutation, par les agents, qui corrigent leur
requête, et par les outils HTTP génériques. Elle ne doit rien révéler de l'implémentation.

### Décision

Toute réponse 4xx ou 5xx est un Problem Details (RFC 9457), servi en `application/problem+json`.

| Règle                    | Comportement                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Problème propre à l'API  | `type` vaut `/problems/<code>` (URI relative avec le chemin complet), `code` la même valeur ; `title` fixe pour chaque type ; `detail` facultatif. |
| Problème générique       | Route inconnue, JSON illisible, 412, 413, 415, 428, 429, 5xx : `type: about:blank`, `title` = libellé du statut, sans `code` ni `detail`. La 401 et la 403 sont des problèmes propres à l'API (`authentication-required`, `recipe-author-required`), décrits dans les sections « Authentification » et « Autorisation ». |
| Validation               | 422 `validation-failed`, avec `errors[]` : `{ detail, pointer }` pour le corps (JSON Pointer RFC 6901, `/items/0/label`), `{ detail, parameter }` pour la query et les paramètres de route ; 20 entrées au plus. |
| Langue                   | `title` et `detail` en anglais, pour les développeurs et les agents. L'application affiche un message traduit à partir de `code`, ou du statut. |
| Contrat                  | Chaque route déclare ses 4xx : `ValidationProblem` en 422 si elle reçoit des données, un schéma propre à la route pour ses codes métier, à `code` ouvert. Les problèmes génériques ne sont pas déclarés. La 400 `app-version-unsupported` est ajoutée à chaque opération après génération (section « Évolution de l'API »). |
| Évolution                | Ajouter un code est additif (`response-property-enum-value-added` en `info` dans oasdiff). Retirer un code ou changer un `type` est cassant. |
| Identifiant de requête   | Absent de la réponse. Le `reqId` des logs peut y être ajouté plus tard sans rien casser : un client ignore les membres qu'il ne connaît pas. |

```json title="Problème de validation"
{
  "code": "validation-failed",
  "status": 422,
  "title": "Request validation failed",
  "type": "/problems/validation-failed",
  "errors": [
    { "detail": "Invalid UUID", "pointer": "/id" },
    { "detail": "Too small: expected string to have >=1 characters", "pointer": "/label" }
  ]
}
```

### Règles de sécurité

Vérifiées contre l'ASVS 5.0.0, les fiches OWASP Error Handling (révisée le 2026-11-10), REST Security et
Logging, l'OWASP API Security Top 10 2023 et la RFC 9457 §5.

| Règle                                                                                          | Référence                         |
| ---------------------------------------------------------------------------------------------- | --------------------------------- |
| Le filtre construit le corps à partir de champs connus. Aucun message d'exception, de Fastify ou d'une bibliothèque n'est renvoyé : Fastify décrit le contrôle qui a échoué, Nest recopie l'URL (`Cannot GET /…`), une erreur inattendue porte son message interne. | ASVS 16.5.1, CWE-209, API8:2023 |
| `detail` vient de textes écrits pour l'API ou des messages Zod. Ces messages ne reprennent pas les valeurs reçues, sauf les noms de clés inconnues d'un `strictObject`. | CWE-209 |
| Un code métier n'est renvoyé qu'après le contrôle d'accès à la ressource ; sinon, 404 générique. Les guards passent avant les pipes : sans authentification, la réponse est une 401 et non une 422. | CWE-204, API1:2023 |
| `errors[]` est plafonné à 20 entrées. Sans plafond, un corps de 1,04 Mo avec 80 000 éléments invalides produisait une réponse de 7,59 Mo. | API4:2023 |
| Tout tableau d'un schéma d'entrée est borné par `.max()` : Zod valide chaque élément. | API4:2023, ASVS 2.2.1 |
| Journalisés : les 5xx et les erreurs inattendues en `error`, les échecs de validation en `warn`, comme événements suspects, avec la route et l'emplacement des champs, sans leur valeur. | ASVS 16.3.3, 16.3.4 |

### Risques acceptés

La 409 `id-conflict` révèle l'existence d'un identifiant (CWE-204) quand il appartient à un autre
utilisateur. RFC 9110 §15.5.4 permet de répondre 404 à la place. Elle est gardée : elle ne confirme qu'un
identifiant que l'appelant possède déjà ; un UUIDv7 ne se devine pas, et un identifiant n'est de toute façon
pas un contrôle d'accès (API1:2023).

La 403 `recipe-author-required` ne révèle rien : une recette est lisible par toute session.

### Mise en œuvre

```ts title="src/problems/problem.ts"
import { HttpException, HttpStatus } from '@nestjs/common'
import * as z from 'zod'

const PROBLEM_MEDIA_TYPE = 'application/problem+json'
const MAX_VALIDATION_ERRORS = 20

// Problem types of the API: `type` is `/problems/<code>` and `title` is fixed per type.
const problemTypes = {
  'cursor-expired': { status: HttpStatus.GONE, title: 'Change cursor expired' },
  'id-conflict': { status: HttpStatus.CONFLICT, title: 'Identifier already in use' },
  'validation-failed': { status: HttpStatus.UNPROCESSABLE_ENTITY, title: 'Request validation failed' },
} as const satisfies { [code: string]: { status: HttpStatus; title: string; }; }

type ProblemCode = keyof typeof problemTypes

const problemMembers = {
  detail: z.string().optional(),
  status: z.int(),
  title: z.string(),
  type: z.string(),
}

const validationErrorSchema = z.object({
  detail: z.string(),
  parameter: z.string().optional(),
  pointer: z.string().optional(),
})

type ValidationError = z.output<typeof validationErrorSchema>

const validationProblemSchema = z.object({
  ...problemMembers,
  code: z.literal('validation-failed'),
  errors: z.array(validationErrorSchema),
}).meta({ id: 'ValidationProblem' })

// Problems a route returns. The `code` enum is open: a new code is an additive change.
const createProblemSchema = <const Codes extends [ProblemCode, ...ProblemCode[]]>(id: string, codes: Codes) => {
  return z.object({ ...problemMembers, code: z.union([z.enum(codes), z.string()]) }).meta({ id })
}

class ProblemException extends HttpException {

  public constructor(
    public readonly code: ProblemCode,
    public readonly members: { detail?: string; errors?: ValidationError[]; } = {},
  ) {
    super(code, problemTypes[code].status)
  }

  public toProblem() {
    const { status, title } = problemTypes[this.code]

    return { code: this.code, status, title, type: `/problems/${this.code}`, ...this.members }
  }

}

export { createProblemSchema, MAX_VALIDATION_ERRORS, PROBLEM_MEDIA_TYPE, ProblemException, validationProblemSchema }
export type { ProblemCode, ValidationError }
```

Le pipe reprend la validation de `StandardSchemaValidationPipe` pour situer chaque erreur : la fabrique
d'exception du pipe de NestJS reçoit les issues, mais pas la partie de la requête validée ni le nom du
paramètre.

```ts title="src/problems/problem-validation.pipe.ts"
import { Injectable, StandardSchemaValidationPipe } from '@nestjs/common'

import { MAX_VALIDATION_ERRORS, ProblemException } from './problem.ts'

import type { ArgumentMetadata, StandardSchemaValidationPipeOptions } from '@nestjs/common'

import type { ValidationError } from './problem.ts'

type Issue = Parameters<NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>>[0][number]

// RFC 6901 escapes `~` and `/` inside a reference token.
const toPointer = (path: string[]) => {
  const tokens = path.map((segment) => {
    return `/${segment.replaceAll('~', '~0').replaceAll('/', '~1')}`
  })

  return tokens.join('')
}

// Body issues are located by a JSON Pointer, query and route parameter issues by their name.
const toValidationError = (issue: Issue, metadata: ArgumentMetadata): ValidationError => {
  const segments = (issue.path ?? []).map((segment) => {
    return String(typeof segment === 'object' ? segment.key : segment)
  })
  const path = metadata.data === undefined ? segments : [metadata.data, ...segments]

  return metadata.type === 'body'
    ? { detail: issue.message, pointer: toPointer(path) }
    : { detail: issue.message, parameter: path[0] ?? '' }
}

@Injectable()
export class ProblemValidationPipe extends StandardSchemaValidationPipe {

  public override async transform<T>(value: T, metadata: ArgumentMetadata): Promise<T> {
    if (metadata.schema === undefined || !this.toValidate(metadata)) {
      return value
    }

    this.stripProtoKeys(value)

    const result = await this.validate<T>(value, metadata.schema)

    if (result.issues !== undefined) {
      const errors = result.issues.slice(0, MAX_VALIDATION_ERRORS).map((issue) => {
        return toValidationError(issue, metadata)
      })

      throw new ProblemException('validation-failed', { errors })
    }

    return result.value
  }

}
```

```ts title="src/problems/problem.filter.ts"
import { STATUS_CODES } from 'node:http'

import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common'

import { PROBLEM_MEDIA_TYPE, ProblemException } from './problem.ts'

import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { FastifyReply, FastifyRequest } from 'fastify'

const FIRST_SERVER_ERROR_STATUS = 500

// The response carries only the members built here, never the message of an exception.
@Catch()
export class ProblemFilter implements ExceptionFilter {

  private readonly logger = new Logger(ProblemFilter.name)

  private toProblem(exception: unknown, request: FastifyRequest) {
    if (exception instanceof ProblemException) {
      if (exception.code === 'validation-failed') {
        this.logger.warn({
          fields: exception.members.errors?.map((error) => {
            return error.pointer ?? error.parameter
          }),
          method: request.method,
          // eslint-disable-next-line unicorn/name-replacements -- pino reads the log message from `msg`.
          msg: 'input validation failed',
          route: request.routeOptions.url,
        })
      }

      return exception.toProblem()
    }

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR

    return { status, title: STATUS_CODES[status] ?? 'Error', type: 'about:blank' }
  }

  public catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp()
    const reply = http.getResponse<FastifyReply>()
    const problem = this.toProblem(exception, http.getRequest<FastifyRequest>())

    // pino-http logs the request with this error rather than a generic one.
    // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- ES2026 method, unknown to the rule.
    if (problem.status >= FIRST_SERVER_ERROR_STATUS && Error.isError(exception)) {
      // eslint-disable-next-line unicorn/name-replacements -- pino-http property name.
      reply.raw.err = exception
    }

    return reply.status(problem.status)
      .type(PROBLEM_MEDIA_TYPE)
      .send(problem)
  }

}
```

Le pipe et le filtre sont globaux, déclarés dans `AppModule` pour s'appliquer aussi aux tests qui montent
le module. Le `app.useGlobalPipes(new ValidationPipe())` de `main.ts` est retiré.

```ts title="src/app.module.ts, dans @Module"
providers: [
  { provide: APP_PIPE, useClass: ProblemValidationPipe },
  { provide: APP_FILTER, useClass: ProblemFilter },
],
```

`@nestjs/swagger` donne à toutes les réponses d'une route le type de contenu de `@ApiProduces`, et
`@ApiResponse({ standardSchema })` remplace un `content` fourni. Le document est donc corrigé après
génération :

```ts title="src/openapi/problem-media-type.ts"
import { PROBLEM_MEDIA_TYPE } from '../problems/problem.ts'

import type { OpenAPIObject } from '@nestjs/swagger'

const FIRST_ERROR_STATUS = 400
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const

// `@nestjs/swagger` gives every response of a route the same media type; error responses are problem details.
export const useProblemMediaType = (document: OpenAPIObject) => {
  const errorResponses = Object.values(document.paths)
    .flatMap((pathItem) => {
      return HTTP_METHODS.map((method) => {
        return pathItem[method]
      })
    })
    .flatMap((operation) => {
      return Object.entries(operation?.responses ?? {})
    })
    .flatMap(([status, response]) => {
      return (response === undefined || !('content' in response) || Number(status) < FIRST_ERROR_STATUS) ? [] : [response]
    })

  for (const response of errorResponses) {
    const json = response.content?.['application/json']

    if (json !== undefined) {
      response.content = { [PROBLEM_MEDIA_TYPE]: json }
    }
  }

  return document
}
```

Dans `src/openapi/document.ts` (section « Chaîne de contrat ») :

```ts title="src/openapi/document.ts"
export const createOpenApiDocument = (app: INestApplication) =>
  useProblemMediaType(
    SwaggerModule.createDocument(app, new DocumentBuilder().setOpenAPIVersion(OPENAPI_VERSION).build(), documentOptions),
  );
```

Une route déclare ses problèmes et lève ses codes métier :

```ts title="Route déclarant ses problèmes"
@Post('shopping-items')
@ApiResponse({ status: 201, standardSchema: shoppingItemSchema })
@ApiResponse({ status: 409, standardSchema: createProblemSchema('CreateShoppingItemProblem', ['id-conflict']) })
@ApiResponse({ status: 422, standardSchema: validationProblemSchema })
public async create(@Body({ schema: createShoppingItemSchema }) body: CreateShoppingItem) {
  // …
  throw new ProblemException('id-conflict')
}
```

L'`id` passé à `createProblemSchema` est propre à la route : Nest fusionne les composants par nom, et le
dernier converti l'emporterait.

### Comportement vérifié

Sur NestJS 12.6.3 et Fastify 5.12.8, avec ce code compilé par SWC :

| Requête                                  | Réponse                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------- |
| Route inconnue                           | 404 `about:blank`, sans l'URL                                                |
| JSON illisible, type de contenu refusé   | 400 et 415 `about:blank`, sans le message de Fastify                         |
| Corps invalide                           | 422, pointeurs `/id`, `/tags/0`, `/notes/a~1b~0c` pour la clé `a/b~c`        |
| Paramètre de route, query invalides      | 422, `parameter: "id"`, `parameter: "limit"`                                 |
| `ProblemException('id-conflict')`        | 409 `/problems/id-conflict`                                                  |
| `Error` levée par le code                | 500 `about:blank`, message et stack seulement dans les logs                  |
| `ServiceUnavailableException`            | 503 `about:blank`, journalisée                                               |
| 5 000 erreurs de validation              | 422, 20 entrées, 1 795 octets                                                |

Toutes portent `Content-Type: application/problem+json; charset=utf-8`. Dans le document, les réponses
4xx sont en `application/problem+json`, les succès en `application/json`. Kubb lit tout type `+json`.

### À régler

- La règle ESLint `zod/prefer-tuple-over-array-length` signale tout `.max()` sur un tableau, y compris
  une borne seule, et entre en conflit avec la règle des tableaux bornés.
- La règle `@darraghor/nestjs-typed/injectable-should-be-provided` ne reconnaît pas un pipe déclaré par
  `{ provide: APP_PIPE, useClass }` et le signale comme non fourni.

### Conséquences

- `ProblemFilter` remplace `ExceptionsHandler` : il rattache l'erreur d'une 5xx à la réponse (`res.err`),
  que `pino-http` journalise sur la ligne de la requête (section « Logs »).
- Un argument invalide par requête est signalé : le pipe valide les arguments de la route séparément.
- L'application traite tout problème sans `code` d'après son statut.
- Les codes métier sont ajoutés à `problemTypes` avec leur fonctionnalité, avec leur statut et leur titre.
- Exception à la 422 de validation : un en-tête `Idempotency-Key` absent ou invalide donne une 400
  (section « Clé d'idempotence »).

### Alternatives écartées

- **`about:blank` partout et `code` en extension** : RFC 9457 fait de `type` l'identifiant principal ; un
  outil générique ne verrait que des statuts.
- **`type` absolu sur un domaine** : le projet n'a pas de domaine, et changer l'URI d'un `type` plus tard
  est cassant.
- **Pointeur sous forme de fragment (`#/label`)**, comme dans l'exemple de la RFC 9457 : RFC 6901 §6 précise
  que la syntaxe de fragment de `application/json` n'est pas JSON Pointer, et le fragment impose un
  encodage en pourcentage.
- **`code` par entrée de `errors[]`** : les codes de Zod (`too_small`…) entreraient dans le contrat. En
  ajouter plus tard est additif.
- **Pipe et filtre par défaut de NestJS** : 400, messages `chemin: message` dans un tableau de chaînes,
  corps `{ message, error, statusCode }` qui recopie les messages des exceptions.
- **404 à la place de la 409 `id-conflict`** : voir « Risques acceptés ».

## Conventions de ressource

Décidé le 2026-12-09.

### Contexte

Les ressources sont lues par l'application mobile, par des agents et par le client généré. Leur forme doit
être prévisible d'une route à l'autre, laisser le contrat évoluer sans casser les clients installés, et
permettre à oasdiff de détecter ce qui casse. Les identifiants (« Identifiants proposés par le client »),
l'horodatage des affectations et le Merge Patch des documents (« Forme des écritures ») sont déjà décidés.

### Décision

| Sujet               | Règle                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Champs et query     | camelCase.                                                                                             |
| Chemins             | kebab-case, collections au pluriel (`/shopping-items`).                                                |
| Booléens            | Sans préfixe `is` (`checked`).                                                                         |
| Valeurs d'enum      | UPPER_SNAKE_CASE (`LUNCH`, `VOLUME`), y compris dans les `pgEnum`, pour n'avoir aucune conversion entre la base et l'API. Exception : le `code` des problèmes reste en kebab-case, identique au dernier segment de son `type`. |
| Valeurs absentes    | Une réponse porte tous ses champs, `null` quand il n'y a pas de valeur : obligatoires et nullables dans le contrat. En requête, un champ facultatif absent ou `null` a le même sens ; en Merge Patch, `null` efface le champ. |
| Champs inconnus     | Un corps de requête qui contient un champ inconnu est refusé : `z.strictObject`, 422 `validation-failed`. |
| `PATCH`             | JSON Merge Patch (`application/merge-patch+json`) pour les documents riches. Les affectations restent en `application/json` avec `changedAt`, qui n'est pas un champ de la ressource. |
| Collections         | Paginées dès leur création, réponse `{ items, nextCursor }`, sans total.                               |

Le choix des valeurs absentes sera réévalué à l'usage.

### Formats

| Type                         | Format                                                       | Exemple                    |
| ---------------------------- | ------------------------------------------------------------ | -------------------------- |
| Instant                      | RFC 3339 en UTC, toujours trois décimales                     | `2026-12-09T10:00:00.000Z` |
| Date locale (planning, DLC)  | RFC 3339 `full-date`                                          | `2026-12-09`               |
| Heure locale                 | `HH:MM:SS`                                                    | `08:00:00`                 |
| Fuseau horaire               | Nom IANA                                                      | `Europe/Paris`             |
| Durée                        | ISO 8601, sans années ni mois (`durationSchema`) ; en entrée, ramenée à la forme que relit une colonne `interval` : semaines en jours, temps jusqu'aux heures (`PT90M` devient `PT1H30M`) | `PT1H30M` |
| Décimal                      | Nombre JSON en réponse ; nombre ou chaîne en entrée (`decimalSchema`) | `12.5`             |

Un décimal tient dans un nombre JSON sans perte : les colonnes `numeric` ont au plus 10 chiffres
significatifs, dans la précision d'un double (RFC 7493 §2.2).

### Pagination

| Règle            | Comportement                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| Paramètres       | `cursor` et `limit`.                                                                                    |
| `limit`          | Entier ≥ 1, 20 par défaut. Au-delà de 100, ramené à 100. `0`, un négatif ou un non-entier : 422.        |
| Contrat          | `minimum: 1`, plafond écrit dans la description, sans `maximum` : le plafond peut changer sans rien casser. |
| Taille de page   | Peut être inférieure à `limit` ; le client suit `nextCursor` jusqu'à `null`.                            |
| Curseur          | Chiffré en AES-256-GCM : il encode les valeurs de tri du dernier élément, son `id` et une empreinte des filtres. |
| Curseur refusé   | Indéchiffrable, altéré ou présenté avec d'autres filtres : 422 `validation-failed` sur `cursor`.        |
| Tri              | Toujours départagé par `id`, pour que la position soit unique.                                          |
| Total            | Absent : coûteux à calculer et difficile à retirer une fois utilisé.                                     |

Les clés de chiffrement viennent de la configuration : la première chiffre, les suivantes déchiffrent
pendant une rotation. Elles sont lues dans `API_CURSOR_KEYS`, en base64url et séparées par des virgules ;
une clé qui ne fait pas 32 octets fait échouer le démarrage.

Le delta (« Suivi des changements ») garde sa forme `{ changes, cursor, hasMore }` : son curseur est une
position de reprise, renvoyée aussi sur la dernière page. Le chiffrement et la règle de `limit` s'y
appliquent.

### Mise en œuvre

```ts title="src/common/zod/pagination-schema.ts"
import * as z from 'zod'

const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 100

// `limit` is a hint: a larger value is brought down to the maximum, and a page may hold fewer items.
const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int()
    .min(1)
    .default(DEFAULT_PAGE_SIZE)
    .transform((limit) => {
      return Math.min(limit, MAX_PAGE_SIZE)
    }),
})

// `nextCursor` is null on the last page.
const createPageSchema = <Item extends z.ZodType>(id: string, item: Item) => {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() }).meta({ id })
}

export { createPageSchema, paginationSchema }
```

```ts title="src/common/api/cursor.ts"
import { Buffer } from 'node:buffer'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const TAG_LENGTH = 16

// `undefined` when the key does not decrypt the cursor: altered, forged, or encrypted with another key.
const decipherCursor = (cursor: string, key: Uint8Array): unknown => {
  try {
    // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- ES2026 method, unknown to the rule.
    const bytes = Uint8Array.fromBase64(cursor, { alphabet: 'base64url' })
    const decipher = createDecipheriv(ALGORITHM, key, bytes.subarray(0, IV_LENGTH))

    decipher.setAuthTag(bytes.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH))

    const content = Buffer.concat([decipher.update(bytes.subarray(IV_LENGTH + TAG_LENGTH)), decipher.final()])

    return JSON.parse(content.toString('utf8'))
  } catch {
    return undefined
  }
}

// Cursors are encrypted: clients can neither read nor forge them. `keys[0]` encrypts, every key decrypts.
const decodeCursor = (cursor: string, keys: Uint8Array[]): unknown => {
  for (const key of keys) {
    const payload = decipherCursor(cursor, key)

    if (payload !== undefined) {
      return payload
    }
  }

  return undefined
}

const encodeCursor = (payload: unknown, keys: [Uint8Array, ...Uint8Array[]]) => {
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, keys[0], iv)
  const content = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])

  return Buffer.concat([iv, cipher.getAuthTag(), content]).toBase64({ alphabet: 'base64url', omitPadding: true })
}

export { decodeCursor, encodeCursor }
```

Le contenu déchiffré est validé par un schéma Zod propre à la route avant usage.

```ts title="src/common/zod/instant-schema.ts"
import * as z from 'zod'

const FRACTIONAL_SECOND_DIGITS = 3

// RFC 3339 instant in UTC with milliseconds, the only form the API sends and accepts.
const instantSchema = z.iso.datetime({ precision: FRACTIONAL_SECOND_DIGITS })

const formatInstant = (instant: Temporal.Instant) => {
  return instant.toString({ fractionalSecondDigits: FRACTIONAL_SECOND_DIGITS })
}

const parseInstant = (value: string) => {
  return Temporal.Instant.from(value)
}

export { formatInstant, instantSchema, parseInstant }
```

Les services convertissent les lignes en réponses : `formatInstant` pour les instants, `toNumber()` pour
les décimaux. `StandardSchemaSerializerInterceptor` valide ensuite la réponse contre son schéma, qui
déclare `instantSchema` et `z.number()`.

Fastify ne lit pas `application/merge-patch+json` par défaut. `useMergePatchParser` lui donne le parser JSON de
Fastify, avec la même protection contre `__proto__` et `constructor`. `useHttpConventions`
(`src/common/http/http-conventions.ts`) l'appelle pour `main.ts` et pour `createApiApp` :

```ts title="src/common/http/merge-patch-parser.ts"
const useMergePatchParser = (app: NestFastifyApplication) => {
  const fastify = app.getHttpAdapter().getInstance()

  fastify.addContentTypeParser('application/merge-patch+json', { parseAs: 'string' }, fastify.getDefaultJsonParser('error', 'error'))
}
```

`app.useBodyParser()` de NestJS ne fournit un parser par défaut que pour `application/json` : pour un
autre type, le corps resterait un `Buffer`.

Les corps de requête sont des `z.strictObject`. L'override de `document.ts` (section « Chaîne de
contrat ») ne retire `additionalProperties: false` que des schémas de réponse, pour que le contrat
annonce le refus des champs inconnus.

### Comportement vérifié

| Vérification                                    | Résultat                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `limit` absent, `50`, `500`                     | 20, 50, 100                                                                |
| `limit` à `0`, `-3`, `2.5`, `abc`               | Refusé                                                                     |
| Curseur relu, avec une nouvelle clé en tête     | Contenu retrouvé                                                           |
| Curseur altéré d'un caractère, autre clé, `abc`, chaîne vide | `undefined`                                                   |
| `Temporal.Instant` sérialisé tel quel            | Précision variable (`…00.123456Z`, `…00Z`) : d'où `formatInstant`          |
| `Decimal` sérialisé tel quel                     | Chaîne (`"12.5"`) : d'où `toNumber()`                                      |
| `instantSchema`                                  | Accepte `…00.123Z` ; refuse `…00Z` et `…00.123+01:00`                      |
| Champ inconnu dans un `z.strictObject`           | Issue `unrecognized_keys` sur l'objet parent, message `Unrecognized key: "quantitty"` ; à la racine, le pointeur est vide |
| `application/merge-patch+json` sans parser       | 415                                                                        |
| Avec le parser                                   | `null` conservé ; `__proto__` et JSON invalide : 400 ; corps de plus de 1 Mio : 413 |
| Kubb 6.7.10, `PATCH` en Merge Patch              | Envoie `application/merge-patch+json` ; type `note?: string \| null` en requête, `note: string \| null` en réponse |
| zod-openapi, champ nullable                       | `type: ["string", "null"]`, dans `required`                               |

Code vérifié par `tsc` et l'ESLint du backend ; parser testé sur Fastify 5.12.8 seul.

### Conséquences

- La pagination par `page` de `paginationSchema` et de `recipeQuerySchema` est remplacée par le curseur.
- La recherche de recettes triée par note, durée ou pertinence pagine sur `(valeur de tri, id)`.
- Les `pgEnum` existants (`meal_slot`, `unit_dimension`) passent en
  UPPER_SNAKE_CASE.
- Rendre nullable un champ existant est cassant (`response-property-became-nullable`, ERR) : la
  nullabilité d'un champ se décide à sa création.
- Retirer un champ d'une réponse est signalé par oasdiff (`response-required-property-removed`, ERR), ce
  qui ne serait pas le cas d'un champ facultatif (`response-optional-property-removed`, INFO).
- Un champ supprimé d'un corps de requête peut rester accepté et ignoré, pour les mutations en attente
  des anciens clients.
- La configuration porte les clés de chiffrement des curseurs.

### Alternatives écartées

- **snake_case** (Zalando) : à rebours de TypeScript, du code existant et des guides Azure.
- **Valeurs d'enum en camelCase**, comme les `pgEnum` actuels : Zalando et Google AIP-126 demandent
  l'UPPER_SNAKE_CASE, qui distingue une valeur d'un nom de champ.
- **Champs nuls omis** (Azure) : plus léger, mais TypeScript ne signale plus un champ oublié dans une
  réponse, et oasdiff ne bloque plus le retrait d'un champ.
- **Champs inconnus ignorés** : une faute de frappe (`quantitty`) passe en silence, et un futur champ du
  même nom entrerait en conflit avec les valeurs déjà envoyées (Zalando).
- **Merge Patch pour toutes les écritures partielles** : `changedAt` y serait lu comme une valeur à écrire.
- **422 au-delà de 100** : baisser le plafond deviendrait cassant (`request-parameter-max-decreased`, ERR),
  sans protéger un client qui doit de toute façon suivre `nextCursor`.
- **Pagination par `offset`** : une ligne ajoutée ou supprimée entre deux pages crée un doublon ou un
  manque (Zalando).
- **Ajouter la pagination plus tard** : un client qui ne suit pas les pages perdrait des éléments sans le
  savoir (AIP-158).
- **Curseur en base64 non chiffré** : lisible, donc fabriqué par un client ou un agent, et son format
  ferait partie du contrat (AIP-158).
- **`nextCursor` omis sur la dernière page** (Azure) : contraire à la règle des valeurs absentes.

## Clé d'idempotence

Décidé le 2026-12-09.

### Contexte

Les commandes composites (« Forme des écritures ») ne sont idempotentes ni par un identifiant client ni
par affectation : ajouter deux fois les ingrédients d'une recette les ajoute deux fois. Elles peuvent être
rejouées par une nouvelle tentative réseau, par un agent, ou depuis la file hors ligne plusieurs jours plus
tard. Elles portent l'en-tête `Idempotency-Key` du brouillon `draft-ietf-httpapi-idempotency-key-header`,
version -09 du 2026-11-21 : document du groupe de travail httpapi, pas encore une RFC.

### Décision

| Règle                   | Comportement                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| Périmètre               | Commandes composites seulement ; l'en-tête y est obligatoire.                                           |
| Valeur                  | Un UUID. La forme du brouillon, chaîne Structured Field (`"019b…"`), et la forme sans guillemets sont acceptées ; comparée en minuscules. |
| Portée                  | Paire (utilisateur, clé) : un utilisateur ne peut pas atteindre les entrées d'un autre (brouillon §5).  |
| Empreinte               | SHA-256 de la méthode, du chemin et du corps aux clés triées.                                           |
| Clé absente ou invalide | 400 `idempotency-key-required`.                                                                         |
| Clé réutilisée, autre empreinte | 422 `idempotency-key-reused`, sans le résultat d'origine.                                       |
| Clé connue, même empreinte | Statut et corps de la première exécution, rejoués tels quels.                                        |
| Requête concurrente     | Attend la fin de la première, puis reçoit sa réponse rejouée : pas de 409.                              |
| Échec                   | Rien n'est enregistré : un nouvel essai réexécute la commande.                                          |
| Rétention               | 90 jours, l'horizon de purge des suppressions (« Suivi des changements »). Une clé expirée réutilisée produit une nouvelle exécution. |

La clé est contrôlée avant le corps : une requête sans clé reçoit la 400 même si son corps est invalide. Le
replay passe après les guards : une session révoquée reçoit sa 401.

La 400 suit le brouillon et fait exception à la 422 de validation (section « Erreurs ») : l'en-tête est
adopté pour être compris des clients qui connaissent le brouillon.

### Exécution

La clé est enregistrée dans la transaction de la commande, en Read Committed :

```sql title="Table idempotency_key"
create table idempotency_key (
  user_id uuid not null references "user" (id),
  key uuid not null,
  fingerprint text not null,
  response_status smallint,
  response_body jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
```

```sql title="Enregistrement de la clé"
-- First statement of the command transaction.
insert into idempotency_key (user_id, key, fingerprint)
values ($1, $2, $3)
on conflict (user_id, key) do select
returning old.key is not null as replayed, fingerprint, response_status, response_body;

-- After the command, before commit.
update idempotency_key
set response_status = $3, response_body = $4
where user_id = $1 and key = $2;
```

| Cas                              | Déroulement                                                                                  |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| Première requête                 | `replayed` est faux ; la commande s'exécute ; la réponse est enregistrée ; commit.           |
| Rejeu                            | `replayed` est vrai ; la ligne donne l'empreinte enregistrée et la réponse ; replay ou 422.  |
| Rejeu pendant la première        | L'insertion attend la fin de la première transaction (« Index Uniqueness Checks ») ; si elle a validé, `do select` renvoie sa ligne, même absente de l'instantané de la requête. |
| Première requête en échec        | Le rollback efface la ligne ; le rejeu en attente insère à son tour et exécute la commande.  |

`do select` existe depuis PostgreSQL 19. L'étiquette vaut `INSERT 0 1` dans les deux cas : seul `replayed`
distingue un rejeu. En Repeatable Read, le rejeu concurrent échoue sur `could not serialize access due to
concurrent update` : la commande reste en Read Committed.

Une tâche quotidienne efface les lignes de plus de 90 jours :

```sql title="Purge quotidienne"
delete from idempotency_key where created_at < now() - interval '90 days';
```

### Mise en œuvre

NestJS n'applique pas les pipes à `@Headers()` (`isPipeable` les exclut) : la clé est lue et validée par un
décorateur de paramètre, qui la passe au service avec l'empreinte.

```ts title="src/idempotency/idempotency-key.decorator.ts"
import { createHash } from 'node:crypto'

import { createParamDecorator } from '@nestjs/common'
import * as z from 'zod'

import { ProblemException } from '../problems/problem.ts'

import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

type IdempotentRequest = { fingerprint: string; key: string; }

const keySchema = z.uuid()

// Object keys are sorted so that a retry serialized in another order has the same fingerprint.
const canonicalize = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => {
      return canonicalize(item)
    })
  }

  if (typeof value !== 'object' || !value) {
    return value
  }

  // Code point order, independent of the server locale. Keys of an object are distinct.
  const entries = Object.entries(value).toSorted(([left], [right]) => {
    return left < right ? -1 : 1
  })

  return Object.fromEntries(entries.map(([name, member]) => {
    return [name, canonicalize(member)]
  }))
}

// The header is a Structured Field string (`"…"`); the unquoted form some clients send is accepted too.
const parseKey = (header: string | undefined) => {
  const isQuoted = header !== undefined && header.length > 1 && header.startsWith('"') && header.endsWith('"')
  const value = isQuoted ? header.slice(1, -1) : header
  const result = keySchema.safeParse(value)

  if (!result.success) {
    throw new ProblemException('idempotency-key-required')
  }

  return result.data.toLowerCase()
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Nest decorators are PascalCase.
const IdempotencyKey = createParamDecorator((_data: unknown, context: ExecutionContext): IdempotentRequest => {
  const request = context.switchToHttp().getRequest<FastifyRequest>()
  const header = request.headers['idempotency-key']
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([request.method, request.url, canonicalize(request.body)]))
    .digest('hex')

  return { fingerprint, key: parseKey(Array.isArray(header) ? undefined : header) }
})

export { IdempotencyKey }
export type { IdempotentRequest }
```

Dans `problemTypes` (section « Erreurs ») :

```ts title="problemTypes"
'idempotency-key-required': { status: HttpStatus.BAD_REQUEST, title: 'Valid Idempotency-Key header required' },
'idempotency-key-reused': { status: HttpStatus.UNPROCESSABLE_ENTITY, title: 'Idempotency-Key already used for another request' },
```

Une commande déclare l'en-tête et ses problèmes ; la 422 réunit la validation et la clé réutilisée :

```ts title="Commande idempotente"
@Post('shopping-lists/:id/add-recipe-ingredients')
@ApiHeader({
  description: 'UUID, also accepted as a Structured Field string. Kept 90 days.',
  name: 'Idempotency-Key',
  required: true,
  schema: { format: 'uuid', type: 'string' },
})
@ApiResponse({
  status: 400,
  standardSchema: createProblemSchema('AddRecipeIngredientsBadRequestProblem', ['app-version-unsupported', 'idempotency-key-required']),
})
@ApiResponse({
  status: 422,
  standardSchema: z.union([validationProblemSchema, createProblemSchema('AddRecipeIngredientsProblem', ['idempotency-key-reused'])]),
})
public async addRecipeIngredients(
  @Param('id', { schema: z.uuid() }) id: string,
  @Body({ schema: addRecipeIngredientsSchema }) body: AddRecipeIngredients,
  @IdempotencyKey() idempotency: IdempotentRequest,
) {
  // …
}
```

Le contrat déclare la forme sans guillemets (`format: uuid`) : c'est celle qu'envoie le client généré, et
celle que vérifient les validateurs de format.

Le client mobile génère la clé à la mise en file de la commande et l'enregistre avec la mutation, comme
l'`id` des créations ; chaque nouvel essai la réutilise.

### Comportement vérifié

Sur NestJS 12.6.3 et Fastify 5.12.8, avec ce décorateur compilé par SWC :

| Requête                                       | Réponse                                                      |
| --------------------------------------------- | ------------------------------------------------------------ |
| Sans en-tête                                  | 400 `idempotency-key-required`                               |
| Sans en-tête, corps invalide                  | 400 `idempotency-key-required`                               |
| `"abc"`, `"` seul, en-tête répété             | 400 `idempotency-key-required`                               |
| UUID en majuscules, avec ou sans guillemets   | Même clé, en minuscules                                      |
| Clés du corps dans un autre ordre             | Même empreinte                                               |
| Autre valeur dans le corps                    | Autre empreinte                                              |

Dans le document, l'en-tête sort en paramètre `in: header`, obligatoire, `format: uuid` ; la 422 en
`anyOf` de `ValidationProblem` et du problème de la route. Kubb 6.7.10 en fait un argument obligatoire
`headers: { 'Idempotency-Key': string }`.

Code vérifié par `tsc` et l'ESLint du backend. Les requêtes SQL ont été exécutées sur PostgreSQL 19.0, avec
deux sessions concurrentes pour les rejeux pendant la première requête.

### Conséquences

- La file hors ligne abandonne les mutations en attente depuis plus de 90 jours : au-delà, le delta répond
  410 et le client se resynchronise.
- Une réponse enregistrée peut être antérieure à l'état actuel ; le client se recale par le delta.
- La taille de la table suit le nombre de commandes sur 90 jours.

### Alternatives écartées

- **Rétention de 24 h** (Stripe) : couvre une nouvelle tentative réseau, pas une file hors ligne rejouée des
  jours plus tard, qui exécuterait la commande une seconde fois.
- **409 sur une requête concurrente** (brouillon) : utile quand le traitement ne tient pas dans une
  transaction ; ici l'attente donne directement la réponse que le client attend.
- **Clé enregistrée hors de la transaction de la commande** : une panne entre les deux laisse une commande
  exécutée sans clé, ou une clé sans commande.
- **`do nothing` puis une lecture séparée** (seule forme avant PostgreSQL 19) : deux requêtes, et un rejeu
  concurrent ne voit la ligne qu'au nouvel instantané de Read Committed.
- **Réponse remplacée par l'état actuel** (permis par AIP-155) : il faudrait relire toutes les ressources
  touchées par la commande.
- **Clé facultative** (AIP-155) : une commande rejouée sans clé s'exécuterait deux fois.
- **Seulement la forme Structured Field** : refuserait les clients qui envoient la clé sans guillemets,
  comme dans la documentation de Stripe.
- **Pas d'empreinte** (permis par le brouillon) : une clé réutilisée par erreur rejouerait la réponse d'une
  autre requête.
- **422 `validation-failed` pour la clé absente** : cohérent avec « Erreurs », mais contraire au brouillon.

## Concurrence et cache

Décidé le 2026-12-09.

### Contexte

Deux appareils peuvent modifier en même temps une recette ou un compte : sans condition,
la seconde écriture efface la première. Côté cache, l'application garde ses données dans le cache persisté
de TanStack Query ; les couches réseau natives ont aussi le leur. Avec Expo SDK 58, `expo/fetch` est le
`fetch` global : sur iOS, il utilise le cache disque partagé de NSURLSession et sa politique par défaut ;
sur Android, le client OkHttp de React Native a un cache disque de 10 Mo, activé par défaut. L'option
`cache` de `fetch` est ignorée par `expo/fetch`. Seul l'en-tête `Cache-Control` de la réponse gouverne ces
caches.

### Décision

| Règle                  | Comportement                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Cache HTTP             | `Cache-Control: no-store` sur toutes les réponses de l'API, erreurs comprises.                            |
| ETag                   | Documents riches (recette, compte) : ETag fort égal à la `version` de la ligne (`"7"`), sur le `GET` et sur la réponse du `PATCH`. |
| Représentation         | Celle d'un document riche ne contient que des données couvertes par sa `version` : la ligne et ses composantes (`ingredientId`, pas le nom de l'ingrédient). |
| `If-Match`             | Obligatoire sur le `PATCH` d'un document riche. Absent ou `*` : 428. Aucune version citée ne correspond : 412. Un ETag faible (`W/"7"`) ne correspond jamais. |
| Rejeu déjà appliqué    | Si la version ne correspond pas mais que le Merge Patch ne change rien à l'état courant, 200 avec l'état courant et son ETag (RFC 9110 §13.1.1). |
| Ordre des vérifications | `If-Match` avant le corps : une requête sans `If-Match` et au corps invalide reçoit 428.                 |
| `If-None-Match` et 304 | Non pris en charge : l'en-tête est ignoré, la réponse est un 200.                                         |

412 et 428 sont des problèmes génériques (section « Erreurs »). L'application les classe par statut : une
412 sur un brouillon de recette laisse l'utilisateur choisir (section « Résolution des conflits ») ; une 428
est un refus définitif, puisqu'elle trahit un bug du client.

`user` passe en `versioned: true`, comme `recipe`.

### Exécution

La mise à jour est conditionnée par la version lue, sans verrou :

```sql title="Mise à jour conditionnelle"
-- 1. État courant ; aucune ligne : 404.
select * from recipe where id = $1;

-- 2. Si sa version n'est pas dans If-Match : 200 si le patch ne change rien, 412 sinon.

-- 3. Le service applique le patch, valide le document et l'écrit à la condition de la version lue.
update recipe
set title = $2, note = $3, version = version + 1
where id = $1 and version = $4
returning version;
```

À l'étape 3, aucune ligne mise à jour signifie qu'une autre écriture est passée depuis l'étape 1 : 412. Les
composantes sont réécrites dans la même transaction, que la version de la racine couvre.

### Mise en œuvre

`src/concurrency/if-match.decorator.ts` :

```ts title="src/concurrency/if-match.decorator.ts"
import { createParamDecorator, HttpException, HttpStatus } from '@nestjs/common'

import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

const strongEtagPattern = /^"(?<version>\d+)"$/u

// Versions named by the strong entity tags of `If-Match`. A weak or malformed tag names none, so it never matches.
const parseVersions = (header: string) => {
  return header.split(',')
    .map((tag) => {
      return strongEtagPattern.exec(tag.trim())?.groups?.version
    })
    .filter((version) => {
      return version !== undefined
    })
    .map(Number)
}

// `*` names no version: the API requires the version the client last read. Resolved before the pipes, so before the body is validated.
const ifMatch = createParamDecorator((_data: unknown, context: ExecutionContext): number[] => {
  const header = context.switchToHttp().getRequest<FastifyRequest>().headers['if-match']

  if (header === undefined || header.trim() === '*') {
    throw new HttpException('Precondition Required', HttpStatus.PRECONDITION_REQUIRED)
  }

  return parseVersions(header)
})

export { ifMatch }
```

`src/concurrency/merge-patch.ts`, qui sert aussi au service pour calculer le document modifié :

```ts title="src/concurrency/merge-patch.ts"
import { isDeepStrictEqual } from 'node:util'

type Json = boolean | number | string | Json[] | { [key: string]: Json; } | null

// RFC 7396, except that `null` sets a member to `null`: the representation keeps every member.
const applyMergePatch = (target: Json | undefined, patch: Json): Json => {
  if (typeof patch !== 'object' || !patch || Array.isArray(patch)) {
    return patch
  }

  const result = (typeof target === 'object' && target && !Array.isArray(target)) ? { ...target } : {}

  for (const [name, value] of Object.entries(patch)) {
    result[name] = value === null ? null : applyMergePatch(result[name], value)
  }

  return result
}

// The patch changes nothing: a retry of an update whose response was lost.
const isAlreadyApplied = (current: Json, patch: Json) => {
  return isDeepStrictEqual(applyMergePatch(current, patch), current)
}

export { applyMergePatch, isAlreadyApplied }
export type { Json }
```

`src/concurrency/etag.ts` :

```ts title="src/concurrency/etag.ts"
const toEtag = (version: number) => {
  return `"${version}"`
}

export { toEtag }
```

`src/common/http/no-store.ts`, appelé par `useHttpConventions`, que `main.ts` et `createApiApp`
(`src/testing/create-api-app.ts`) appellent avant l'initialisation, car Fastify refuse un hook une fois l'app prête. `onRequest` passe avant le routage, le guard et
le filtre : l'en-tête couvre aussi les 401, les 404 de route inconnue et les 500.

```ts title="src/common/http/no-store.ts"
// Every response, errors included, tells clients and native HTTP caches not to store it. Fastify refuses a hook once the app is initialized.
const useNoStore = (app: NestFastifyApplication) => {
  app.getHttpAdapter().getInstance()
    .addHook('onRequest', (_request, reply, done) => {
      reply.header('cache-control', 'no-store')
      done()
    })
}
```

Route (extrait) : l'en-tête `If-Match` et l'ETag de la réponse sont déclarés dans le contrat.

```ts title="Route PATCH"
@Patch(':id')
@ApiConsumes('application/merge-patch+json')
@ApiHeader({ name: 'If-Match', description: 'ETag of the version read.', required: true, schema: { type: 'string' } })
@ApiOperation({
  operationId: 'updateRecipe',
  summary: 'Change a recipe of the caller, as of the version it read. A patch that changes nothing returns the recipe as it is',
})
@ApiResponse({ description: 'The recipe as it is now', headers: etagHeader, standardSchema: recipeSchema, status: HttpStatus.OK })
@ApiResponse({ standardSchema: recipeAuthorProblemSchema, status: HttpStatus.FORBIDDEN })
@ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
@SerializeOptions({ schema: recipeSchema })
public async update(
  @currentPrincipal() principal: SessionPrincipal,
  @Param({ schema: recipeParametersSchema }) { id }: RecipeParameters,
  @Body({ schema: recipePatchSchema }) patch: RecipePatch,
  @ifMatch() versions: number[],
  @Res({ passthrough: true }) reply: FastifyReply,
) {
  const { recipe, version } = await this.recipesService.update(principal, { id, patch, versions })

  reply.header('ETag', toEtag(version))

  return recipe
}
```

Kubb génère un argument obligatoire `headers: { 'If-Match': string }` et type `result.headers.get('ETag')`
d'après `ApiResponse.headers`.

### Comportement vérifié

NestJS 12.6.3 et Fastify 5.12.8, avec `ProblemFilter` et `ProblemValidationPipe`, sur une route `PATCH`
dont le stockage est simulé en mémoire. La mise à jour conditionnelle est exécutée sur PostgreSQL 18 par les
tests du dépôt des recettes (section « Modification et suppression de recette »).

| Cas                                              | Résultat                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| `GET`                                            | 200, `ETag: "3"`, `Cache-Control: no-store`                      |
| Route inconnue, paramètre invalide (404, 422)    | `Cache-Control: no-store`                                        |
| `PATCH` sans `If-Match`, ou `If-Match: *`        | 428 `about:blank`                                                |
| `If-Match: "3"`                                  | 200, `ETag: "4"`                                                 |
| Même requête rejouée avec `"3"`                  | 200, `ETag: "4"`, état inchangé                                  |
| `"3"` avec une autre valeur                      | 412 `about:blank`                                                |
| `W/"4"`                                          | 412                                                              |
| `"2", "4"`                                       | 200, `ETag: "5"`                                                 |
| Rejeu d'un `null` sur un champ déjà `null`       | 200                                                              |
| Sans `If-Match`, corps invalide                  | 428                                                              |
| Kubb 6.8.3                                       | `headers: { 'If-Match': string }` obligatoire ; `ETag` proposé par `headers.get` |

### Conséquences

- Un client, ou un agent, doit lire un document riche avant de le modifier.
- Un rejeu après une réponse perdue réussit, sans demander à l'utilisateur de choisir entre deux versions
  identiques.
- La représentation d'une recette donne les identifiants des ingrédients : l'application lit leurs noms par
  `GET /ingredients?ids=…` (section « Référentiels »).
- Aucune réponse de l'API n'est écrite dans les caches disque natifs. `no-store` ne garantit pas la
  confidentialité (RFC 9111 §5.2.2.5) : c'est une précaution, pas une protection.

### À différer

| Sujet                    | Déclencheur                                                                                   |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `If-None-Match` et 304   | Une lecture volumineuse et fréquente, mesurée. L'ETag de version sert tel quel. TanStack Query ne gère pas le 304 et Kubb le traite comme une erreur : il faudra un `queryFn` qui renvoie la donnée en cache. Le comportement de NSURLSession sous `expo/fetch` avec un `If-None-Match` posé par l'application est à tester sur un appareil. |

### Alternatives écartées

- **ETag par hash de la représentation** (recommandé par les guidelines Azure) : le rejeu d'une écriture
  dont la réponse s'est perdue porte l'ancien ETag, qui ne correspond pas davantage à un hash qu'à une
  version ; la mise à jour ne serait plus une simple condition sur une colonne.
- **`@fastify/etag`** : hash du corps, 304 sur toutes les méthodes alors que RFC 9110 §13.1.2 demande une
  412 hors `GET` et `HEAD`, et aucun traitement d'`If-Match`.
- **`Cache-Control: private`** : n'interdit que les caches partagés ; les caches disque de NSURLSession et
  d'OkHttp, privés, stockeraient les réponses et pourraient leur attribuer une fraîcheur heuristique
  (RFC 9111 §4.2.2).
- **`If-Match` facultatif** : un client qui l'oublie écrase sans le savoir les modifications d'un autre.
- **Problèmes propres à l'API pour 412 et 428** : le statut suffit à l'application pour les classer.

## Évolution de l'API

Décidé le 2026-12-09.

### Contexte

Les binaires de l'application restent installés des mois sans mise à jour, et leur file hors ligne peut
rejouer des mutations des jours plus tard. Un changement cassant doit donc attendre que les versions qui
dépendent de l'ancien contrat ne soient plus en circulation, et le serveur doit pouvoir refuser une
version trop ancienne. Aucune RFC ni aucun brouillon IETF ne traite de la version minimale d'une
application ; la pratique documentée (Firebase Remote Config) compare la version installée à un paramètre
`minimum_version`.

### Décision

| Règle                  | Comportement                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Version de l'API       | Aucune : ni préfixe dans l'URL, ni en-tête de version.                                                     |
| Évolution              | Additive, contrôlée par oasdiff (section « CI de la spec »). Les clients ignorent les membres inconnus et traitent les enums de réponse comme ouverts ; les corps de requête refusent les champs inconnus. |
| Identification         | L'application envoie `App-Version` (version native, `1.4.0`) et `App-Platform` (`ios`, `android`) sur chaque requête. Le log de requête les contient (section « Logs »). |
| Version minimale       | Une par plateforme, en variable d'environnement. Vérifiée à chaque requête qui porte `App-Version`, avant le routage, l'authentification et le corps. |
| Version refusée        | Inférieure au minimum, ou illisible (autre chose qu'un à trois entiers) : 400 `app-version-unsupported`. |
| Sans `App-Version`     | Aucune vérification : agents, outils, tiers.                                                               |
| Dépréciation           | `deprecated: true` dans le contrat. Pas d'en-têtes `Deprecation` ni `Sunset`.                              |
| Rupture                | Retrait après le relèvement du minimum, jamais en même temps (ci-dessous).                                 |

L'application classe `app-version-unsupported` par son `code`, avant le statut : elle garde sa file de
mutations, cesse de l'envoyer et affiche un écran de mise à jour bloquant. La nouvelle version rejoue la
file (section « Résolution des conflits »).

### Procédure de rupture

1. Une nouvelle version de l'application cesse d'utiliser l'élément.
2. L'élément est marqué `deprecated: true` dans le contrat.
3. Les logs de requête montrent quelles versions l'appellent encore.
4. Le minimum est relevé au-dessus de ces versions.
5. L'élément est retiré, plus tard : les files hors ligne des anciennes versions sont rejouées après la
   mise à jour et peuvent encore le viser.

oasdiff 1.42.0 accepte le retrait d'un élément déjà marqué :

| Retrait                                    | Sans `deprecated`                                | Avec `deprecated`                                             |
| ------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------- |
| Opération                                  | `api-removed-without-deprecation` (ERR)          | `api-removed-with-deprecation` (INFO)                         |
| Propriété obligatoire d'une réponse        | `response-required-property-removed` (ERR)       | `response-required-property-removed-with-deprecation` (INFO)  |

`--deprecation-days-stable` et `--deprecation-days-beta` restent à 0, leur valeur par défaut : aucune date
`x-sunset` n'est exigée. C'est le relèvement du minimum qui autorise le retrait, pas une date.

### Statut de la version refusée

Aucun statut ne s'impose ; le `code` porte le sens.

| Statut | Écarté parce que                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------- |
| 426    | Réservé aux changements de protocole ; le serveur doit envoyer `Upgrade` (RFC 9110 §15.5.22).             |
| 403    | Désigne un refus d'accès ; l'application la classe en refus définitif et retirerait la mutation (section « Résolution des conflits »). |
| 410    | Désigne une ressource disparue ; GitHub l'utilise pour une version d'API retirée, mais l'application classe la 410 en refus définitif et retirerait la mutation. |

La 400 est aussi classée en refus définitif : un client qui ne connaît pas encore ce `code` retirerait la
mutation. Le `code` existe donc dès la première version publiée.

### Mise en œuvre

Dans l'application :

```bash title="Installation d'expo-application"
cd mobile && npx expo install expo-application
```

```ts title="Identification de l'application"
import * as Application from 'expo-application'
import { Platform } from 'react-native'

import { client } from './services/api/gen/.kubb/client'

// `nativeApplicationVersion` is null on the web only: Kubb leaves out a null header.
client.setConfig({
  baseURL: apiUrl,
  headers: { 'App-Platform': Platform.OS, 'App-Version': Application.nativeApplicationVersion },
})
```

Dans `problemTypes` (section « Erreurs ») :

```ts title="problemTypes"
'app-version-unsupported': { status: HttpStatus.BAD_REQUEST, title: 'App version no longer supported' },
```

`src/app-version/app-version.hook.ts` :

```ts title="src/app-version/app-version.hook.ts"
import { createProblemSchema, PROBLEM_MEDIA_TYPE, ProblemException } from '../problems/problem.ts'
import type { ProblemCode } from '../problems/problem.ts'

import type { FastifyReply, FastifyRequest } from 'fastify'

type MinimumVersions = { [platform: string]: string | undefined; }

const PROBLEM_CODE = 'app-version-unsupported' satisfies ProblemCode
const VERSION_PARTS = 3

const appVersionProblemSchema = createProblemSchema('AppVersionProblem', [PROBLEM_CODE])
const versionPattern = /^\d+(?:\.\d+){0,2}$/u

// The first part that differs decides.
const isBelow = (version: number[], minimum: number[]) => {
  for (const [position, part] of version.entries()) {
    const bound = minimum[position] ?? 0

    if (part !== bound) {
      return part < bound
    }
  }

  return false
}

// `1.2` reads as `1.2.0`. Anything else than one to three integers is not a version.
const parseVersion = (value: string) => {
  return versionPattern.test(value) ? [...value.split('.').map(Number), 0, 0].slice(0, VERSION_PARTS) : undefined
}

// Applies only to requests carrying `App-Version`. Platforms without a minimum accept every well-formed version.
const rejectUnsupportedAppVersion = (minimums: MinimumVersions) => {
  const bounds = new Map<string, number[]>()

  for (const [platform, minimum] of Object.entries(minimums)) {
    const bound = minimum === undefined ? undefined : parseVersion(minimum)

    if (minimum !== undefined && bound === undefined) {
      throw new Error(`Invalid minimum app version for ${platform}: ${minimum}`)
    }

    if (bound !== undefined) {
      bounds.set(platform, bound)
    }
  }

  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { 'app-platform': platform, 'app-version': header } = request.headers
    const version = typeof header === 'string' ? parseVersion(header) : undefined
    const bound = typeof platform === 'string' ? bounds.get(platform) : undefined
    const isSupported = version !== undefined && (bound === undefined || !isBelow(version, bound))

    if (header === undefined || isSupported) {
      return
    }

    const exception = new ProblemException(PROBLEM_CODE)
    const problem = exception.toProblem()

    reply.status(problem.status).type(PROBLEM_MEDIA_TYPE)
      .send(problem)
  }
}

export { appVersionProblemSchema, rejectUnsupportedAppVersion }
```

Le hook répond lui-même : il tourne avant NestJS, hors de portée de `ProblemFilter`. Fastify arrête la
requête quand un hook `async` a appelé `reply.send()` avant de se terminer.

Dans `src/config/config.ts`, sous `app` :

```ts title="src/config/config.ts"
minimumVersions: {
  android: process.env.MIN_APP_VERSION_ANDROID,
  ios: process.env.MIN_APP_VERSION_IOS,
},
```

Dans `main.ts`, après le hook `Cache-Control` (section « Concurrence et cache »), pour que la réponse
refusée porte aussi `no-store` :

```ts title="src/main.ts"
fastify.addHook('onRequest', rejectUnsupportedAppVersion(configService.getOrThrow('app.minimumVersions', { infer: true })))
```

Un minimum mal formé arrête le démarrage.

Le problème est déclaré sur chaque opération après génération du document. Une route qui déclare
elle-même une 400 ajoute `app-version-unsupported` aux codes de son schéma :

```ts title="Route déclarant une 400"
@ApiResponse({
  status: 400,
  standardSchema: createProblemSchema('AddRecipeIngredientsBadRequestProblem', ['app-version-unsupported', 'idempotency-key-required']),
})
```

`src/openapi/app-version-problem.ts` :

```ts title="src/openapi/app-version-problem.ts"
import { PROBLEM_MEDIA_TYPE } from '../problems/problem.ts'

import type { OpenAPIObject, ReferenceObject, SchemaObject } from '@nestjs/swagger'

export type ConvertedSchema = { schema: ReferenceObject | SchemaObject; components?: { [id: string]: SchemaObject; }; }

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const

/*
 * Any operation answers 400 `app-version-unsupported` to an outdated app (`rejectUnsupportedAppVersion`).
 * A route that declares its own 400 lists that code in its problem schema.
 */
export const declareAppVersionProblem = (document: OpenAPIObject, problem: ConvertedSchema) => {
  const operations = Object.values(document.paths).flatMap((pathItem) => {
    return HTTP_METHODS.flatMap((method) => {
      return pathItem[method] ?? []
    })
  })

  for (const operation of operations) {
    operation.responses['400'] ??= { content: { [PROBLEM_MEDIA_TYPE]: { schema: problem.schema } }, description: 'Bad Request' }
  }

  return { ...document, components: { ...document.components, schemas: { ...document.components?.schemas, ...problem.components } } }
}
```

`src/openapi/document.ts` remplace la version des sections « Chaîne de contrat » et « Erreurs » : le
schéma du problème passe par le même convertisseur que ceux des routes.

```ts title="src/openapi/document.ts"
import { DocumentBuilder, SwaggerModule, type SwaggerDocumentOptions } from '@nestjs/swagger';
import { createSchema } from 'zod-openapi';

import { appVersionProblemSchema } from '../app-version/app-version.hook.ts';
import { declareAppVersionProblem, type ConvertedSchema } from './app-version-problem.ts';
import { useProblemMediaType } from './problem-media-type.ts';

import type { INestApplication } from '@nestjs/common';
import type { $ZodType } from 'zod/v4/core';

const OPENAPI_VERSION = '3.1.0';

const convertSchema = (schema: unknown, io: 'input' | 'output') =>
  createSchema(schema as $ZodType, {
    io,
    openapiVersion: OPENAPI_VERSION,
    opts: {
      // Responses may gain fields; clients must ignore unknown properties. Request bodies reject them.
      override: (ctx) => {
        if (io === 'output' && ctx.jsonSchema.additionalProperties === false) delete ctx.jsonSchema.additionalProperties;
      },
    },
  });

// Every schema passed to route decorators is a Zod schema.
const documentOptions: SwaggerDocumentOptions = {
  standardSchemaConverter: (schema, { schemaType }) => convertSchema(schema, schemaType),
};

export const createOpenApiDocument = (app: INestApplication) =>
  declareAppVersionProblem(
    useProblemMediaType(
      SwaggerModule.createDocument(app, new DocumentBuilder().setOpenAPIVersion(OPENAPI_VERSION).build(), documentOptions),
    ),
    convertSchema(appVersionProblemSchema, 'output') as ConvertedSchema,
  );
```

Marquer un élément déprécié :

```ts title="Opération dépréciée"
@ApiOperation({ deprecated: true })
```

```ts title="Propriété dépréciée"
const recipeSchema = z.object({ servings: z.int().meta({ deprecated: true }) })
```

### Comportement vérifié

NestJS 12.6.3 et Fastify 5.12.8, avec `ProblemFilter` et `ProblemValidationPipe` ; minimums `ios: 1.4.0`,
`android: 1.3`.

| Requête                                                 | Réponse                                                        |
| ------------------------------------------------------- | -------------------------------------------------------------- |
| Sans `App-Version`                                      | 200                                                            |
| iOS `1.4.0`, `1.4`, `1.10.0`, `2` ; Android `1.3.0`     | 200                                                            |
| iOS `1.3.9`, Android `1.2.99`                           | 400 `app-version-unsupported`, `application/problem+json`, `Cache-Control: no-store`, sans exécuter la route |
| `abc`, `1.4.0-beta`, `1.4.0.1`, vide, en-tête répété    | 400 `app-version-unsupported`                                  |
| `0.1.0` sans `App-Platform`, ou pour une plateforme sans minimum | 200                                                   |
| Route inconnue, version trop ancienne                   | 400 `app-version-unsupported` (404 avec une version acceptée)  |
| JSON illisible, sans `Idempotency-Key`, version trop ancienne | 400 `app-version-unsupported`                            |
| Minimum `1.4.0-beta`                                    | Erreur à la création du hook                                   |

Dans le document, chaque opération a une 400 : `AppVersionProblem`, ou le problème de la route qui liste
aussi ce code. Redocly (`recommended-strict`) ne signale rien sur ces réponses. Kubb 6.8.3 type la 400 de
chaque fonction ; `client.setConfig({ headers })` ajoute les deux en-têtes à chaque requête, à côté
d'`Idempotency-Key`, et omet un en-tête `null`.

Le hook et `app-version-problem.ts` passent l'ESLint et le `tsc` du backend.

### Conséquences

- Une version trop ancienne ne peut plus rien faire, lecture comprise : le minimum ne se relève qu'une fois
  la mise à jour disponible dans les stores.
- Chaque route documente la 400 de version, y compris pour les clients qui n'envoient pas `App-Version`.
- Ajouter une 400 propre à une route publiée ajoute une valeur au `code` de sa 400 :
  `response-property-enum-value-added`, passée en `info` (section « Client généré »). Un `anyOf` des deux
  problèmes serait signalé `response-body-any-of-added` (ERR), règle qui vaut pour tous les statuts. Ces
  niveaux viennent de `checker/rules.go` d'oasdiff 1.42.0 ; oasdiff n'a pas été exécuté sur ce cas.
- La version minimale se change sans déploiement de code, par variable d'environnement et redémarrage.

### À différer

| Sujet                                      | Déclencheur                                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| En-têtes `Deprecation` et `Sunset`         | Des clients tiers (RFC 9745, RFC 8594 ; `Sunset` ne précède pas `Deprecation`).              |
| Version datée en en-tête                   | Une rupture qui ne peut pas attendre le relèvement du minimum, ou des tiers qui exigent des garanties de stabilité. Sans l'en-tête, le serveur garde le comportement courant : l'ajout est additif. |
| Invitation à mettre à jour, non bloquante  | Décision produit ; équivalent du `latest_version` de Firebase.                                |
| Identification d'une mise à jour EAS       | L'adoption d'`expo-updates` : le JS, client d'API compris, change sans changer la version native. Envoyer `Updates.updateId` ou un numéro propre. |

### Alternatives écartées

- **Version dans l'URL (`/v1`)** : une seule application consomme l'API, et la version minimale suffit à
  retirer un contrat ; un préfixe se changerait dans toutes les routes et tous les clients.
- **Endpoint de configuration au lancement** : l'application appelle l'API au démarrage, et la première
  réponse refusée suffit ; une seule source de vérité, sans endpoint supplémentaire.
- **426, 403, 410** : voir « Statut de la version refusée ».
- **Date de retrait (`x-sunset`, `--deprecation-days-*`)** : une date ne dit pas si les versions qui
  utilisent l'élément sont encore installées.
- **En-têtes de dépréciation lus par l'application et remontés en télémétrie** : les logs du serveur ont
  déjà la version de chaque appelant.
- **`x-stability-level: alpha` sur les opérations nouvelles** : les exclurait des contrôles d'oasdiff
  jusqu'à leur publication, mais un oubli du passage en `stable` laisserait l'opération hors contrôle.
- **Problème déclaré en `anyOf` avec celui de la route** : voir « Conséquences ».

## Authentification

Décidé le 2026-12-09. Révisé le 2026-12-26 : mis en œuvre côté API, sans groupe d'utilisateurs (« foyer »).
Révisé le 2026-12-29 : le compte est optionnel, l'application s'utilise d'abord en invité.

### Contexte

L'application doit identifier chaque utilisateur pour scoper ses données, sans dépendre d'un fournisseur
d'identité tiers en v1. Le compte se connecte par l'interface native de l'application, sans navigateur. Un
client public ne peut pas garder de secret : RFC 9700 §4.14.2 exige que ses refresh tokens soient rotés
ou liés à l'appareil, et que la réutilisation d'un jeton remplacé révoque le jeton actif. NIST SP 800-63B-4
exclut l'e-mail comme facteur d'authentification, mais admet un code de récupération envoyé par e-mail.

### Décision

| Règle                 | Comportement                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| Invité                | Sans compte, l'application ouvre une session d'invité. Le compte sert à retrouver ses données sur plusieurs appareils. |
| Connexion             | Par passkey seulement.                                                                                     |
| Compte                | Identifié par son adresse e-mail, vérifiée à l'inscription et stockée dans `user_identity`.               |
| Code par e-mail       | Pour l'inscription et la récupération seulement, jamais pour se connecter.                                |
| Récupération          | Un code, puis une nouvelle passkey. Les autres sessions sont fermées et l'utilisateur est prévenu par e-mail. |
| Session               | Jeton d'accès opaque de 15 min, vérifié en base à chaque requête ; refresh roté à chaque usage.            |
| Durée                 | 90 jours d'inactivité, 365 jours au maximum, même rafraîchie. Invité : 365 jours d'inactivité, sans maximum. |
| Transport             | `Authorization: Bearer` pour le jeton d'accès ; le refresh dans le corps de sa route.                      |
| Stockage des secrets  | Jetons : SHA-256. Codes e-mail : HMAC-SHA256 sous une clé serveur. Rien n'est stocké en clair.            |
| Refus                 | 401 `authentication-required` avec `WWW-Authenticate` (RFC 6750 §3).                                       |
| Fin                   | Fermeture de la session courante, des autres sessions, suppression du compte.                             |

Les réponses aux demandes de code sont identiques que l'adresse ait un compte ou non. À une inscription
avec une adresse connue, l'e-mail envoyé le dit au lieu de contenir un code ; à une récupération avec une
adresse inconnue aussi.

### Invités

Un invité est une ligne `user` sans `user_identity` : ses données lui sont rattachées comme à un compte, et
les routes ne font pas la différence. `GET /me` renvoie `null` pour son nom et son adresse, et `isGuest`
accompagne ses jetons.

| Cas                                          | Comportement                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------- |
| Premier lancement                            | L'application appelle `POST /sessions/guest` : il faut une connexion internet. |
| Création d'un compte                         | Avec la session de l'invité, le compte reprend son id et donc ses données. Les sessions de l'invité sont fermées. |
| Connexion à un compte existant, récupération | Les données de l'invité ne sont pas fusionnées : l'application le fait confirmer, puis supprime l'invité (`DELETE /me`). |
| Perte de l'appareil ou de la session         | Les données sont perdues : rien ne permet de prouver qu'on était cet invité.  |

La session d'un invité est la seule clé de ses données : elle n'a pas de durée maximale, au contraire de celle
d'un compte, qui se rouvre avec une passkey.

Les invités abandonnés ne sont pas encore purgés. Seule la limite de requêtes par adresse IP freine leur
création.

### Passkeys

`@simplewebauthn/server` 14.2.1, avec ces options :

| Option                                   | Valeur                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------- |
| `authenticatorSelection.residentKey`     | `required` : passkey découvrable, la connexion ne demande pas l'adresse.                |
| `userVerification`, `requireUserVerification` | `required`, `true` : Face ID, empreinte ou code de l'appareil.                     |
| `attestationType`                        | `none`.                                                                                  |
| `excludeCredentials`                     | Les passkeys déjà enregistrées pour le compte.                                          |
| `expectedRPID`                           | Le domaine de l'application.                                                            |
| `expectedOrigin`                         | `https://<rpID>` (iOS) et `android:apk-key-hash:<empreinte>` (Android), une par certificat de signature. |

L'origine Android est le SHA-256 du certificat de signature, en base64url sans remplissage, préfixé par
`android:apk-key-hash:` (documentation Android, « Create passkeys »). L'origine iOS est `https://` suivi du
rpID : seule une réponse d'un ingénieur Apple sur les forums développeurs (2022) le dit, aucune
documentation officielle. `@simplewebauthn/server` ne documente pas les origines natives ; son code compare
`expectedOrigin` par égalité exacte et ses propres tests utilisent une origine Android.

Le défi est stocké haché (`passkey_challenge`), avec son but (`SIGN_UP`, `RECOVERY`, `AUTHENTICATION`), l'id du
compte et le HMAC de l'adresse pour les deux premiers, et une expiration à 5 min. Il est consommé au premier usage, quel que soit le résultat, par le callback
`expectedChallenge`. Une connexion avec un credential inconnu consomme aussi son défi.

Données stockées par passkey : identifiant du credential, clé publique, compteur, transports, état de
sauvegarde (`credentialBackedUp`), compte, dates de création et de dernier usage. Le compte peut lister et
supprimer ses passkeys, la dernière comprise : la récupération en crée une autre.

### Codes par e-mail

| Règle        | Valeur                                                                     |
| ------------ | -------------------------------------------------------------------------- |
| Format       | 6 chiffres, tirés par `crypto.randomInt`.                                  |
| Validité     | 10 min, usage unique, par adresse et par but (`sign-up`, `recovery`).      |
| Remplacement | Un nouveau code invalide le précédent.                                     |
| Essais       | 5 par code ; au-delà, le code est supprimé.                                |
| Envois       | 5 par adresse et par heure.                                                |
| Stockage     | HMAC-SHA256 sous une clé serveur, comparé en temps constant.               |

Un code à 6 chiffres n'a qu'un million de valeurs : son SHA-256 simple se retrouve par force brute (157 ms
sur le banc). La clé HMAC est une variable d'environnement secrète, `EMAIL_CODE_KEY`.

### Sessions et jetons

Un jeton s'écrit `<id de session>.<vérificateur>`. Le vérificateur fait 256 bits aléatoires ; seul son
SHA-256 est stocké. L'id retrouve la session sans index sur le hash.

Une session stocke : compte, hash du jeton d'accès et son expiration, hash du refresh actif, hash de son
parent direct, date de création, date du dernier refresh, date de révocation.

| Refresh présenté                     | Réponse                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| Le refresh actif                     | Nouvelle paire ; l'ancien actif devient le parent.                                      |
| Son parent direct                    | Nouvelle paire, qui remplace l'active ; le parent reste le parent. Couvre la réponse perdue. |
| Un autre jeton de la session         | Révocation de la session, 401.                                                          |
| Session révoquée, ou expirée (voir « Durée ») | 401.                                                    |

Le serveur ne peut pas renvoyer la paire active au parent : il n'en garde que les hashes. Un voleur qui
présente le parent obtient donc une paire, mais le refresh suivant de l'application légitime présente un
jeton qui n'est plus ni actif ni parent, et la session est révoquée avec la paire du voleur.

La lecture et la mise à jour de la session se font dans une transaction, la ligne verrouillée
(`SELECT … FOR UPDATE`), pour que deux refresh simultanés ne remplacent pas le même jeton.

Les écarts à NIST SP 800-63B-4 sont consignés, comme le demande ASVS 5.0 (7.1.1) :

| Règle NIST (AAL1)                                  | Ici                                                                       |
| -------------------------------------------------- | ------------------------------------------------------------------------- |
| Durée maximale de session de 30 jours (SHOULD)      | 365 jours : une reconnexion mensuelle pèse sur une application de tous les jours, et la passkey ne protège que l'ouverture de session. |

### Réponse 401

| Requête                                           | `WWW-Authenticate`              |
| ------------------------------------------------- | ------------------------------- |
| Sans `Authorization`, ou avec un autre schéma     | `Bearer`                        |
| Jeton Bearer invalide, expiré ou révoqué          | `Bearer error="invalid_token"`  |

Le corps est un Problem Details `authentication-required`. La route de refresh répond aussi par cette 401
quand le refresh est refusé.

En développement seulement, une requête sans `Authorization` est faite au nom de l'utilisateur
`DEV_SESSION_USER_ID`, si cette variable est fixée : l'application mobile s'en sert tant qu'elle n'a pas
d'écran de connexion. Cette session n'est pas stockée.

### Routes

| Route                                    | Effet                                                                             |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| `POST /sign-up/email-code`               | Envoie un code à l'adresse. 202.                                                  |
| `POST /sessions/guest`                   | Crée un invité et ouvre sa session.                                               |
| `POST /sign-up/passkey-options`          | Vérifie et consomme le code, renvoie les options de création de la passkey. Session d'invité facultative. |
| `POST /sign-up`                          | Vérifie la passkey, crée le compte et ouvre une session.                          |
| `POST /account-recovery/email-code`      | Envoie un code à l'adresse. 202.                                                  |
| `POST /account-recovery/passkey-options` | Vérifie et consomme le code, renvoie les options de création de la passkey.       |
| `POST /account-recovery`                 | Vérifie la passkey, ferme les autres sessions, prévient par e-mail, ouvre une session. |
| `POST /sessions/passkey-options`         | Renvoie les options de connexion.                                                 |
| `POST /sessions`                         | Vérifie la passkey et ouvre une session.                                          |
| `POST /sessions/refresh`                 | Remplace la paire de jetons.                                                      |
| `GET /me/passkeys`, `DELETE /me/passkeys/{id}` | Liste les passkeys du compte, en supprime une.                              |

Le nom et l'adresse sont renvoyés à `POST /sign-up` : le défi ne garde que le HMAC de l'adresse, comparé à
celle reçue, pour ne pas stocker en clair l'adresse d'une inscription abandonnée.

| Refus                                                   | Réponse                     |
| ------------------------------------------------------- | --------------------------- |
| Code faux, expiré, déjà utilisé ou épuisé               | 403 `email-code-rejected`   |
| Passkey ou défi refusé                                  | 403 `passkey-rejected`      |
| Adresse qui a eu un compte pendant l'inscription        | 409 `account-exists`        |
| 6ᵉ envoi dans l'heure                                   | 429 `too-many-email-codes`  |

### Principal et clients

| Règle            | Comportement                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| Routes REST      | N'acceptent que les sessions de l'application, celles de cette section. Un jeton émis pour un autre client n'y figure pas : 401. |
| Services         | Reçoivent le principal (`SessionPrincipal`), jamais un `userId` nu. La politique d'autorisation le lit.       |
| Module           | `AuthModule` porte les sessions, les passkeys et les codes ; il exporte `SessionGuard`, `publicRoute` et le type du principal. |
| Clients, scopes  | Aucun en v1 ; à différer (ci-dessous).                                                                        |

Un agent n'utilise jamais un jeton de l'application. La spécification d'autorisation MCP 2026-07-28 fait
du serveur MCP un serveur de ressources OAuth :
- il « MUST » vérifier que le jeton lui a été émis (audience, RFC 8707) ;
- il ne transmet jamais le jeton reçu à une API en amont ;
- un scope manquant reçoit une 403 avec `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`.

Les outils MCP appellent les services directement, avec un principal qui portera alors le client et ses
scopes ; la signature des services ne change pas.

### Côté application

- **401 sur une requête** : un seul refresh à la fois ; les requêtes en attente rejouent avec la nouvelle
  paire. Deux refresh envoyés avec le même jeton font remplacer la première paire par la seconde : si
  l'application gardait la première, son refresh suivant révoquerait la session.
- **401 sur le refresh** : écran de connexion. La file de mutations est gardée ; elle repart après la
  connexion du même compte, et elle est vidée avec les données locales si un autre compte se connecte.
- **Stockage des jetons** : `expo-secure-store`, `keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`
  pour que la synchronisation en arrière-plan les lise après le premier déverrouillage. Exclus de la
  sauvegarde automatique Android. Effacés au premier lancement après une réinstallation iOS, où le trousseau
  survit à la suppression de l'application.
- **Passkeys** : `react-native-passkey`, sans config plugin et aux codes d'erreur précis ; WebAuthn dans un
  navigateur. Une passkey annulée est redemandée avec les mêmes options, sans nouveau code. Un navigateur ne distingue
  pas une annulation d'un refus ou d'une attente trop longue (`NotAllowedError`) : l'application invite à réessayer.
  Le navigateur intégré à une autre application, comme celle de Google sur iPhone, peut répondre la même erreur sans rien
  afficher : le message conseille alors d'ouvrir la page dans Safari ou Chrome.
- **Sans session** : la première 401 crée un invité, et la requête est renvoyée. Si l'appareil garde les données d'un
  compte, elle ouvre plutôt l'écran de connexion, une seule fois jusqu'à la session suivante ; « Continuer sans compte »
  efface ces données.
- **Navigateur** : la session d'un invité est gardée dans `localStorage`, sans quoi recharger la page perdrait ses
  données. Celle d'un compte reste en mémoire.
- **Déconnexion** : révoque la session, puis efface le cache et la file ; l'écran Compte demande confirmation si des
  changements de Courses attendent encore. Hors ligne, la session reste ouverte sur l'API jusqu'à son expiration.
- **Domaine** : `PASSKEY_DOMAIN`, lu par `mobile/app.config.ts` au moment du build, donne `webcredentials` à iOS.

| Fichier de `mobile/src`             | Rôle                                                              |
| ----------------------------------- | ----------------------------------------------------------------- |
| `session/session.ts`                | État de la session, et demande de connexion.                      |
| `session/session-transport.ts`      | Jeton sur chaque requête, refresh et rejeu.                       |
| `session/account-session.ts`        | Ouverture et fin de session, avec les données locales du compte.  |
| `services/passkeys`                 | Création et lecture d'une passkey, par plateforme.                |
| `navigation/auth-navigator`         | Connexion, inscription et récupération.                           |

### Fin de session et suppression du compte

| Route                    | Effet                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `DELETE /sessions/current` | Révoque la session du jeton.                                                     |
| `DELETE /sessions`       | Révoque toutes les sessions du compte sauf la courante.                            |
| `DELETE /me`             | Supprime le compte : sessions, passkeys, codes, `user_identity` et les données de l'utilisateur (App Store 5.1.1(v), ASVS 7.4.2). |

La ligne `user` reste, anonymisée : elle ne porte aucune donnée identifiante, et les recettes publiques de
l'auteur, que d'autres utilisateurs planifient ou ont enregistrées, la référencent (`recipe.created_by_user_id`
et `meal_plan_entry.recipe_id` sont en `restrict`). Ses recettes restent ; sa liste de courses, son stock, son
planning, ses rayons, ses emplacements, ses préférences, ses réglages, ses allergènes, ses recherches
récentes, ses sessions de cuisine, ses recettes enregistrées et ses photos qu'aucune recette ne montre sont
supprimés. Ses notes restent dans la moyenne des recettes, rattachées à cette ligne `user` anonymisée ; leurs
remarques, qu'il était seul à lire, sont effacées. S'il recrée un compte, il peut noter à nouveau les mêmes
recettes. Un test échoue si une table qui porte `user_id` n'est pas couverte (`OWNED_TABLES`, dans
`accounts.repository.ts`). Les codes e-mail restent jusqu'à leur expiration, une heure au plus : ils ne
contiennent que des HMAC, et comptent les envois.

Google Play exige en plus une page web de demande de suppression, déclarée dans le formulaire Data safety.

### Prérequis

- Un domaine, qui sert le rpID, `/.well-known/apple-app-site-association` (`webcredentials`) et
  `/.well-known/assetlinks.json` (`delegate_permission/common.get_login_creds`).
- Un development build : les passkeys ne fonctionnent pas dans Expo Go.
- Un service d'envoi d'e-mails.

### Mise en œuvre

| Fichier de `backend/src`               | Rôle                                                                    |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `auth/session.guard.ts`                | Guard global ; `@publicRoute()` marque les routes sans jeton, `@optionalSession()` celles où il est facultatif. |
| `auth/session-tokens.ts`               | Format, hash et comparaison des jetons.                                 |
| `auth/sessions.service.ts`             | Ouverture, vérification, rotation et fermeture des sessions.            |
| `auth/email-codes.service.ts`          | Codes par e-mail, essais et envois comptés.                             |
| `auth/passkey-ceremonies.service.ts`   | Options, défis et vérification par SimpleWebAuthn.                      |
| `auth/accounts.repository.ts`          | Création et suppression d'un compte.                                    |
| `mail/mailer.ts`                       | Envoi par SMTP (`nodemailer`), TLS obligatoire, ou par l'API HTTPS de Cloudflare. |

| Table               | Catégorie | Contenu                                                  | Expiration              |
| ------------------- | --------- | -------------------------------------------------------- | ----------------------- |
| `email_code`        | éphémère  | HMAC de l'adresse et du code, but, essais                | 1 h, pour compter les envois |
| `passkey_challenge` | éphémère  | Hash du défi, but, id du compte, HMAC de l'adresse       | 5 min                   |
| `passkey`           | entité    | Données de la passkey                                    | Aucune                  |
| `user_session`      | éphémère  | Hashes des jetons                                        | 90 jours sans refresh, 365 pour un invité |

Chaque insertion d'un code ou d'un défi supprime un petit lot de lignes expirées. `app_readonly` ne lit aucune
de ces tables.

| Variable                          | Hors développement | En développement, si vide           |
| --------------------------------- | ------------------ | ----------------------------------- |
| `EMAIL_CODE_KEY`                  | Requise            | Une clé à chaque démarrage          |
| `PASSKEY_RP_ID`, `PASSKEY_ORIGINS` | Requises          | `localhost`, `http://localhost`     |
| `MAIL_FROM`, et `SMTP_URL` ou `CLOUDFLARE_EMAIL_*` | Requises | Les e-mails sont écrits dans les logs |
| `API_TRUSTED_PROXIES`             | Vide sans proxy    | Aucun proxy                         |

### Limite de débit

Chaque route de `/sign-up`, `/account-recovery` et `/sessions` accepte 30 requêtes par minute et par adresse IP
(par réseau /64 en IPv6), avec `@nestjs/throttler`. Au-delà : 429, avec `Retry-After`, pendant une minute.

- Derrière un proxy, toutes les requêtes viendraient de son adresse. `API_TRUSTED_PROXIES` nomme ceux dont
  `X-Forwarded-For` donne celle du client ; un client qui atteint l'API directement ne peut pas l'usurper.
- Les compteurs sont en mémoire : ils repartent de zéro au redémarrage, et chaque instance a les siens. Plusieurs
  instances demanderaient un stockage partagé.
- Cette 429 n'a pas de `code`, contrairement à `too-many-email-codes` : l'application affiche un autre message.

### Comportement vérifié

Les cas ci-dessous ont été joués avant la mise en œuvre sur un banc isolé. Les tests de bout en bout du backend
(`auth.e2e-spec.ts`, `sessions.e2e-spec.ts`) en rejouent l'essentiel par les routes, sur PostgreSQL 19.

Banc : `@simplewebauthn/server` 14.2.0, NestJS 12.6.3, Fastify 5.12.8, Node 26.13.0. Un
authentificateur logiciel (ES256, attestation `none`, flags BE et BS) joue le téléphone. Sessions, défis et
codes en mémoire, avec les règles ci-dessus.

| Cas                                                                   | Résultat                                         |
| --------------------------------------------------------------------- | ------------------------------------------------ |
| Inscription puis connexion, origine `https://<rpID>`                  | Vérifiées ; compte retrouvé par le credential    |
| Origine `android:apk-key-hash:…` listée dans `expectedOrigin`         | Acceptée                                         |
| Origine étrangère                                                     | Refusée                                          |
| Sans vérification de l'utilisateur (flag UV absent)                   | Refusée, inscription et connexion                |
| Réponse rejouée, défi d'un autre compte, défi de plus de 5 min        | Refusée                                          |
| Credential inconnu                                                    | Refusé, défi consommé                            |
| Code e-mail : bon but, mauvais but, réemploi, code remplacé           | Accepté, refusé, refusé, refusé                  |
| Code e-mail : 5ᵉ essai, 6ᵉ essai avec le bon code, après 10 min       | Accepté, refusé, refusé                          |
| 6ᵉ envoi dans l'heure                                                  | Refusé                                           |
| Jeton d'accès après 15 min ; refresh présenté comme jeton d'accès      | Refusés                                          |
| Refresh actif, puis parent direct                                     | Nouvelle paire ; la paire remplacée ne fonctionne plus |
| Jeton plus ancien que le parent                                       | Session révoquée, paire active comprise          |
| Voleur qui présente le parent, puis refresh de la victime             | Paire pour le voleur, puis révocation de la session et de cette paire |
| Deux refresh simultanés, l'application garde la première réponse      | Session révoquée à son refresh suivant           |
| 90 jours sans refresh ; refresh mensuel au-delà de 365 jours          | Refusés                                          |
| Fermeture des autres sessions, puis de la courante                    | Conformes                                        |
| Sans `Authorization` ; `Basic …`                                      | 401, `WWW-Authenticate: Bearer`, `application/problem+json` |
| Jeton invalide ; refresh comme jeton d'accès                          | 401, `Bearer error="invalid_token"`              |
| `bearer` en minuscules ; route `@publicRoute()` sans jeton            | 200                                              |

Non vérifié : deux refresh simultanés sur PostgreSQL (le verrou de ligne), les bibliothèques passkey mobiles sur de vrais appareils,
l'envoi d'e-mails par un vrai serveur SMTP, et le certificat à déclarer quand Google re-signe l'application (Play App Signing).

### Conséquences

- Chaque requête authentifiée lit la session en base, par clé primaire ; la révocation est immédiate.
- Un voleur de refresh garde l'accès jusqu'au refresh suivant de l'application légitime, qui révoque la
  session.
- Changer d'écosystème (iPhone vers Android) passe par la récupération, sauf si le gestionnaire de mots de
  passe synchronise les passkeys entre les deux.
- La boîte mail donne accès au compte par la récupération ; la notification par e-mail et la fermeture des
  autres sessions rendent la prise de contrôle visible.
- Les passkeys n'existent qu'à partir du development build et du domaine.

### À trancher

| Sujet                                   | Avant                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| Fournisseur d'e-mails et domaine de production | La mise en production.                                                      |
| Langue des e-mails                      | L'ouverture à des anglophones : ils sont en français seulement.                 |
| Origines Android sous Play App Signing  | La première publication sur Google Play.                                        |

### À différer

| Sujet                                                  | Déclencheur                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Purge des invités abandonnés                           | L'ouverture à de vrais utilisateurs.                                     |
| Ajout d'une passkey à un compte connecté               | Un utilisateur avec deux écosystèmes, iPhone et Android.                 |
| Serveur d'autorisation OAuth, clients, scopes, 403 `insufficient_scope` | Le premier tiers ou le premier agent (serveur MCP). Les scopes se découpent sur les outils MCP réels. |
| Scopes sur les routes REST                             | Le premier tiers qui appelle l'API REST directement.                     |

### Alternatives écartées

- **`react-native-passkeys`** : ses erreurs ne distinguent pas une annulation d'une passkey déjà présente.
- **Fournisseurs d'identité tiers (Apple, Google)** : exclus en v1. Sans eux, l'App Store n'exige pas Sign in
  with Apple (4.8 : connexion par le seul système de comptes de l'éditeur).
- **Code e-mail seul pour se connecter** : l'e-mail n'est pas un facteur d'authentification (NIST
  SP 800-63B-4), et le code s'hameçonne.
- **Mot de passe avec TOTP ou SMS** : un secret réutilisable à protéger, exposé à l'hameçonnage ; le SMS est
  un authentificateur restreint ; au niveau AAL2, NIST exige quand même une option résistante à
  l'hameçonnage.
- **Codes de secours gardés hors ligne au lieu de l'e-mail** : un code perdu est un compte perdu.
- **Jeton de session unique à expiration glissante** : un jeton volé reste utilisable sans être détecté.
- **JWT d'accès** : pas de révocation immédiate ; utile seulement avec plusieurs serveurs de ressources.
- **Refresh lié à l'appareil (DPoP)** : aucune bibliothèque React Native maintenue.
- **Fenêtre de tolérance en secondes pour la rotation** : ne couvre pas une réponse perdue suivie d'heures
  hors ligne.
- **Renvoyer la paire active au parent** : impossible avec des jetons stockés hachés.
- **SHA-256 simple des codes e-mail** : se retrouve par force brute.
- **Better Auth** : un jeton de session unique sans rotation, stocké en clair, et une intégration Expo par
  cookies.
- **`@nestjs/passport`, `@nestjs/jwt`, `bcrypt`** : ni JWT ni mot de passe.
- **Clients et scopes dès la v1** (`client_id` et scopes en base, scope requis sur chaque route) : un
  découpage choisi sans consommateur pour le valider, et que l'application, qui les reçoit tous, ne met
  jamais à l'épreuve. Les routes REST refusent déjà tout autre client.
- **Services appelés avec un `userId`** : l'arrivée du client et des scopes obligerait à reprendre la
  signature de chaque service.

## Autorisation

Décidé le 2026-12-09. Révisé le 2026-12-10.

### Contexte

En v1, chaque donnée appartient à un utilisateur : liste de courses, stock, planning, rayons, emplacements,
préférences, recettes enregistrées. Les recettes sont publiques : toute session les lit, seul leur auteur les
modifie. Un accès à l'objet d'un autre utilisateur est le premier risque de l'OWASP API Security Top 10 2023
(API1:2023, BOLA). Sa prévention demande un contrôle « in every function that uses an input from the client
to access a record in the database », et des tests de ce contrôle qui bloquent le déploiement.

Les entrées et les sorties sont déjà en liste blanche : corps en `z.strictObject` (section « Conventions de
ressource »), réponses filtrées par `StandardSchemaSerializerInterceptor` (section « Chaîne de contrat »).

### Décision

| Règle                     | Comportement                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| Routes de l'utilisateur   | Sous `/me/…`, routes d'objet comprises : `/me/shopping-items/{id}/checked`.                            |
| Requêtes de l'utilisateur | Les dépôts reçoivent le principal et filtrent toujours sur `user_id = principal.userId and id = $id`. L'objet d'un autre utilisateur est introuvable : 404. Les composantes passent par leur racine. |
| Recettes                  | Sous `/recipes`, lisibles par toute session. `/me/recipes` liste les recettes de l'appelant et celles qu'il a enregistrées. Seul l'auteur (`created_by_user_id`) modifie ou supprime une recette : 403 `recipe-author-required` pour les autres. |
| Politique                 | Une politique par domaine, appelée dans les services, reçoit le principal.                            |
| Référentiels              | Ingrédients, unités, allergènes… : lisibles par toute session.                                       |
| Administrateur            | Les routes `/admin/…` lèvent ces règles pour lui seul (section « Administration »).                   |
| Tests                     | Chaque route qui reçoit un identifiant a un test où un autre utilisateur reçoit 404, ou 403 `recipe-author-required` sur l'écriture d'une recette. Ils bloquent la CI. |
| RLS                       | Aucune en v1 (« À différer »).                                                                       |

Le préfixe `/me` sépare les données de l'appelant du catalogue public `/recipes`. Les groupes d'utilisateurs
ajouteront leurs routes sous `/groups/{groupId}/…` (« À différer »).

### Réponses

| Refus                                        | Réponse                        | Conduite du client                                 |
| -------------------------------------------- | ------------------------------ | -------------------------------------------------- |
| Objet d'un autre utilisateur, ou absent      | 404                            | Retire la mutation                                 |
| Écriture sur la recette d'un autre auteur    | 403 `recipe-author-required`   | Retire la mutation, comme un refus définitif       |

La recette d'un autre auteur est lisible : une 404 sur son écriture contredirait sa lecture.

### Mise en œuvre

Type de problème, dans `problemTypes` :

```ts title="problemTypes"
'recipe-author-required': { status: HttpStatus.FORBIDDEN, title: 'Only the recipe author can do this' },
```

`SessionGuard` pose le principal sur la requête (section « Authentification ») ; un décorateur le passe aux
contrôleurs, qui le transmettent aux services :

```ts title="src/auth/current-principal.ts"
import { createParamDecorator } from '@nestjs/common'

import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

import type { SessionPrincipal } from './sessions.ts'

// Set by `SessionGuard`, which runs on every non-public route.
const currentPrincipal = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<FastifyRequest & { session: SessionPrincipal; }>().session
})

export { currentPrincipal }
```

```ts title="src/recipes/recipe-policy.ts"
import { ProblemException } from '../problems/problem.ts'

import type { SessionPrincipal } from '../auth/sessions.ts'

const requireAuthor = (principal: SessionPrincipal, recipe: { createdByUserId: string; }) => {
  if (recipe.createdByUserId !== principal.userId) {
    throw new ProblemException('recipe-author-required')
  }
}

export { requireAuthor }
```

Les contrôleurs des données de l'utilisateur portent le préfixe `me` ; les chemins des exemples de route
des autres sections (`@Post('shopping-items')`…) sont relatifs à ce préfixe :

```ts title="Préfixe me"
@Controller('me')
class ShoppingItemsController {

  @Put('shopping-items/:id/checked')
  public async check(@currentPrincipal() principal: SessionPrincipal, @Param('id', { schema: z.uuid() }) id: string) {
    // …
  }

}
```

### À vérifier

Exécutés sur PostgreSQL 18 par l'application, derrière un guard de développement, remplacé depuis par `SessionGuard` : le décorateur
`currentPrincipal` et le filtrage du dépôt des recettes (`GET /me/recipes` ne rend que les recettes de
l'utilisateur et celles qu'il a enregistrées, sans les supprimées). `SessionGuard` et la politique des
recettes (`requireAuthor`) était à écrire : elle l'est, appelée par la modification et la suppression de recette,
et testée par les tests du service. `SessionGuard` n'est pas écrit.

### Conséquences

- La portée d'une requête est le principal : aucune lecture en base en plus de la session.
- Le contrôle est dans les dépôts et les politiques, pas dans un guard HTTP : un outil MCP, qui appelle les
  services sans passer par HTTP (section « Authentification »), reçoit le même.
- Un oubli du filtre `user_id` dans un dépôt n'est rattrapé que par les tests entre utilisateurs.
- Les contraintes d'unicité et les clés étrangères échappent de toute façon à la RLS (documentation
  PostgreSQL 18) : la 409 `id-conflict` reste un risque accepté (section « Erreurs »).

### À différer

| Sujet                                   | Déclencheur                                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Groupes d'utilisateurs                  | Le partage de données entre utilisateurs. Un utilisateur crée un groupe, le nomme et y invite d'autres utilisateurs ; il peut appartenir à plusieurs groupes ; un foyer n'est qu'un groupe ainsi nommé. Les routes partagées passent sous `/groups/{groupId}/…`, derrière un guard qui charge l'appartenance de l'appelant. Les données qui passent au groupe restent à décider. |
| RLS PostgreSQL en défense en profondeur | Un accès à la base qui contourne les services : moteur de synchronisation qui lit PostgreSQL (D1), SQL direct par des personnes ou des agents. Demande une transaction par requête avec `set_config(…, true)`, une politique par table, et une vérification sur un vrai PostgreSQL. |
| Moteur d'autorisation (OpenFGA, Cedar)  | Un partage relationnel qu'il faut interroger (« tout ce que je peux voir »).                   |

### Alternatives écartées

- **Routes plates (`/shopping-items/{id}`)** : la portée resterait implicite, `/recipes` mêlerait le
  catalogue public et les recettes de l'appelant, et les groupes changeraient le sens des routes existantes
  au lieu d'en ajouter.
- **404 sur l'écriture de la recette d'un autre auteur** : contredit sa lecture.
- **RLS dès la v1** : une transaction par requête, lecture comprise, une connexion tenue pendant toute la
  requête, une politique par table et des exceptions pour les tables de l'authentification, sans accès à la
  base autre que les services.

## Observabilité

Décidé le 2026-12-09.

### Contexte

Les logs sortent en JSON avec un `reqId` (section « Logs »), mais rien ne relie une requête de
l'application à son traitement par le backend, ni ce traitement à ses requêtes SQL. Les colonnes
`trace_id` des tables `kind:event`, `kind:history` et `kind:ephemeral` lisent `app.trace_id`, que rien ne
fixe encore. L'image Docker n'a pas de sonde : un orchestrateur ne peut savoir ni si le processus répond,
ni s'il peut servir.

### Décision

| Sujet                    | Comportement                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Traces du backend        | SDK OpenTelemetry (`sdk-node`), chargé par `node --import` avant l'application. Instrumentations : `http`, `@fastify/otel`, `pg`, `pino`. Aucune instrumentation NestJS. |
| Export                   | OTLP, configuré par les variables standard (`OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`…). Sans point d'envoi, aucune instrumentation n'est construite. |
| Identifiant              | Un seul : l'identifiant de trace est le `reqId` des logs et la valeur de `app.trace_id`. Trace désactivée : `reqId` en UUID, colonnes `trace_id` à `null`. |
| Auteur                   | `app.user_id` reçoit l'utilisateur du principal ; les colonnes `changed_by` le lisent.               |
| Logs                     | `trace_id`, `span_id`, `trace_flags` ajoutés à chaque log émis dans une requête. Les logs restent sur la sortie standard, sans envoi OTLP. |
| Réponse                  | Aucun en-tête de trace en v1.                                                                       |
| Sondes                   | `GET /health/live` : 204 sans dépendance. `GET /health/ready` : 204 si `select 1` répond en moins d'une seconde, 503 sinon. Publiques, hors du contrat, ni journalisées ni tracées. |
| Application              | Sentry React Native ; `traceparent` envoyé au seul domaine de l'API.                                |
| Métriques                | Aucune en v1 (« À différer »).                                                                      |

`/health/live` ne vérifie pas la base : une panne de PostgreSQL retire le backend du trafic par
`/health/ready` sans le faire redémarrer.

### Mise en œuvre

```bash title="Installation d'OpenTelemetry"
yarn workspace @food/backend add --exact @opentelemetry/api@1.10.0 @opentelemetry/sdk-node@0.302.0 @opentelemetry/instrumentation-http@0.302.0 @fastify/otel@1.0.3 @opentelemetry/instrumentation-pg@0.79.1 @opentelemetry/instrumentation-pino@0.72.1
```

```ts title="src/telemetry.ts"
// Loaded with `node --import` before the app, so the instrumented modules are patched when first loaded.
import { env } from 'node:process'

import { FastifyOtelInstrumentation } from '@fastify/otel'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg'
import { PinoInstrumentation } from '@opentelemetry/instrumentation-pino'
import { NodeSDK } from '@opentelemetry/sdk-node'

const isProbe = (url: string | undefined) => {
  return url?.startsWith('/health/') ?? false
}

// Instrumentations patch their modules as soon as they are constructed.
const startTracing = () => {
  const sdk = new NodeSDK({
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (request) => {
          return isProbe(request.url)
        },
      }),
      new FastifyOtelInstrumentation({
        registerOnInitialization: true,
        ignorePaths: (route) => {
          return isProbe(route.url)
        },
      }),
      new PgInstrumentation(),
      // Logs already go to stdout: only the trace fields are added.
      new PinoInstrumentation({ disableLogSending: true }),
    ],
  })

  sdk.start()
}

// The SDK defaults to an OTLP exporter on localhost: without an endpoint, tracing stays off.
if (env.OTEL_EXPORTER_OTLP_ENDPOINT !== undefined) {
  startTracing()
}
```

```dockerfile title="Dockerfile"
CMD ["node", "--import", "./dist/telemetry.js", "dist/main.js"]
```

L'identifiant de requête est celui de la trace active :

```ts title="src/logger/request-id.ts"
import { randomUUID } from 'node:crypto'

import { trace } from '@opentelemetry/api'

// The trace id when tracing is on, so logs, spans and `trace_id` columns share one id.
export const generateRequestId = () => {
  return trace.getActiveSpan()?.spanContext().traceId ?? randomUUID()
}
```

`main.ts` passe `genReqId: generateRequestId` à `FastifyAdapter` (section « Logs »).

Toute transaction qui écrit est ouverte par `Transactions.write`, qui fixe `app.user_id` et
`app.trace_id` avant tout autre ordre. Les dépôts écrivent par `transactions.current`, qui lève hors d'une
transaction ouverte ainsi ; les lectures seules restent sur `drizzleService.database`. Un `write` imbriqué
rejoint la transaction en cours : un intercepteur, celui de la clé d'idempotence par exemple, peut l'ouvrir
avant le service. L'identifiant de trace se lit sur le span actif, sans faire remonter la requête jusqu'au
dépôt ; sans trace, la chaîne vide devient `null` par le `nullif` des colonnes.

```ts title="src/database/transactions.ts"
type Transaction = Parameters<Parameters<DrizzleService['database']['transaction']>[0]>[0]

@Injectable()
class Transactions {

  private readonly storage = new AsyncLocalStorage<Transaction>()

  public constructor(private readonly drizzleService: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Reads a document from one snapshot: its root and components belong to the same version. A nested call joins the open transaction.
  public async read<Result>(work: () => Promise<Result>) {
    if (this.storage.getStore() !== undefined) {
      return work()
    }

    return this.drizzleService.database.transaction(async (transaction) => {
      return this.storage.run(transaction, work)
    }, { accessMode: 'read only', isolationLevel: 'repeatable read' })
  }

  // Opens every transaction that writes; a nested call joins the open one.
  public async write<Result>(principal: SessionPrincipal, work: () => Promise<Result>) {
    if (this.storage.getStore() !== undefined) {
      return work()
    }

    return this.drizzleService.database.transaction(async (transaction) => {
      const traceId = trace.getActiveSpan()?.spanContext().traceId ?? ''

      // History and event rows read their author and trace from these settings. `set_config(…, true)` is `SET LOCAL`, which takes no parameter.
      await transaction.execute(sql`select set_config('app.user_id', ${principal.userId}, true), set_config('app.trace_id', ${traceId}, true)`)

      return this.storage.run(transaction, work)
    })
  }

  // Repositories write, and read documents, through it: a write outside `write` fails instead of skipping `set_config`.
  public get current() {
    const transaction = this.storage.getStore()

    if (transaction === undefined) {
      throw new Error('No open transaction: go through Transactions.read or Transactions.write.')
    }

    return transaction
  }

}
```

`DrizzleModule` fournit et exporte `Transactions`. Un service se teste avec un faux
`{ read: (work) => work(), write: (_principal, work) => work() }`.

Les sondes sont exclues du middleware de `nestjs-pino`, dans `getLoggerParameters` :

```ts title="src/logger/logger-parameters.ts"
return {
  // Probes are neither logged nor given a request id.
  exclude: [{ method: RequestMethod.GET, path: 'health/{*probe}' }],
  pinoHttp: {
    // …
  },
}
```

```ts title="src/health/health.controller.ts"
import { setTimeout as sleep } from 'node:timers/promises'

import { Controller, Get, HttpCode, HttpStatus, ServiceUnavailableException } from '@nestjs/common'
import { ApiExcludeController, ApiOperation } from '@nestjs/swagger'
import { sql } from 'drizzle-orm'

import { publicRoute } from '../auth/session.guard.ts'
import { DrizzleService } from '../database/drizzle.service.ts'

const READINESS_TIMEOUT_MS = 1_000

const rejectAfter = async (milliseconds: number) => {
  // eslint-disable-next-line unicorn/name-replacements -- Node option name.
  await sleep(milliseconds, undefined, { ref: false })

  throw new Error(`No answer within ${milliseconds} ms`)
}

@Controller('health')
@ApiExcludeController()
@publicRoute()
export class HealthController {

  public constructor(private readonly drizzle: DrizzleService) {
    // Dependencies are parameter properties.
  }

  // Fails only if the process cannot answer: a database outage must not restart it.
  @Get('live')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Liveness probe' })
  // eslint-disable-next-line @typescript-eslint/class-methods-use-this -- Route handlers are instance methods.
  public live() {
    // The response is the check.
  }

  @Get('ready')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Readiness probe' })
  public async ready() {
    try {
      await Promise.race([this.drizzle.database.execute(sql`select 1`), rejectAfter(READINESS_TIMEOUT_MS)])
    } catch (error) {
      throw new ServiceUnavailableException('Database unavailable', { cause: error })
    }
  }

}
```

```ts title="src/health/health.module.ts"
import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { HealthController } from './health.controller.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [HealthController],
})
export class HealthModule {
  // Declaration only.
}
```

`HealthModule` s'ajoute aux `imports` d'`AppModule`.

Dans l'application, Sentry ne propage la trace qu'à l'API, et en `traceparent` en plus de `sentry-trace` :

```ts title="Sentry dans l'application"
Sentry.init({
  dsn: …,
  tracePropagationTargets: [/^https:\/\/api\.…\//],
  propagateTraceparent: true,
})
```

### Comportement vérifié

Node 26.13, NestJS 12.6.3 et Fastify 5.12.8 avec `nestjs-pino`, export en mémoire, base simulée.

| Cas                                                   | Résultat                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Requête sur une route paramétrée                      | Spans `http`, Fastify, route `/households/:householdId/items`, gestionnaire `ItemsController.list`. |
| `traceparent` entrant                                 | Trace reprise : même identifiant de trace.                                |
| Log émis dans le gestionnaire, « request completed »  | `trace_id`, `span_id`, `trace_flags` présents ; `reqId` égal à `trace_id`. |
| SDK absent, désactivé ou sans point d'envoi           | `reqId` en UUID ; `pg` non instrumenté sans point d'envoi.                |
| Point d'envoi injoignable                             | Application normale, rien sur la sortie d'erreur.                         |
| `node --import ./dist/telemetry.js`, sans `--experimental-loader` | `http`, Fastify, `pino` et `pg` importé en ESM instrumentés.  |
| `/health/ready`, base en panne                        | 503.                                                                      |
| `/health/ready`, base sans réponse                    | 503 après 1 002 ms.                                                       |
| Sondes                                                | Ni span ni log.                                                           |

Les fichiers passent l'ESLint et le `tsc` du backend.

`Transactions`, sur PostgreSQL 18 avec `drizzle-orm` 0.45.4 et `pg` 8.23.1, dans un projet d'essai :

| Cas                                                   | Résultat                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------- |
| Deux écritures dans un `write`                        | Lignes attribuées à l'utilisateur du principal par le défaut de colonne.  |
| `write` imbriqué                                      | Même transaction ; un seul `set_config`.                                  |
| Exception dans le `write`                             | Aucune ligne écrite.                                                      |
| 40 `write` concurrents, un utilisateur chacun         | 80 lignes, chacune attribuée à son utilisateur.                           |

Non vérifié : les spans `pg` et `/health/ready` sur un vrai PostgreSQL, la réception par un collecteur
OTLP, le `CMD` du `Dockerfile`, Sentry dans l'application.

### Conséquences

- Pendant une panne de la base, chaque sonde de disponibilité en échec écrit une erreur : la 503 est
  journalisée (section « Erreurs »).
- Sans `enableShutdownHooks`, les spans encore en mémoire sont perdus à l'arrêt du processus.
- L'instrumentation par `--import` seul est un constat sur Node 26.13 : la documentation OpenTelemetry
  prescrit encore `--experimental-loader`. Une nouvelle instrumentation qui ne prend pas doit être
  revérifiée avec le chargeur.
- Le nom du contrôleur NestJS n'apparaît que dans le span du gestionnaire, créé par `@fastify/otel` ;
  aucun span pour les guards, les pipes ou les intercepteurs.

### À différer

| Sujet                                    | Déclencheur                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Métriques OpenTelemetry                  | Une alerte sur la latence ou le taux d'erreur qu'un fournisseur ne tire pas des traces. |
| Commentaires SQL (`addSqlCommenterCommentToQueries`) | Une requête lente à rattacher à sa trace depuis `pg_stat_statements`. |
| Fournisseur de traces                    | Le premier déploiement.                                                         |
| Instrumentation NestJS                   | Une version d'`@opentelemetry/instrumentation-nestjs-core` qui prend en charge NestJS 12. |
| En-tête de trace dans la réponse         | Une version publiée de Trace Context qui en définit un.                         |

### Alternatives écartées

- **`@opentelemetry/instrumentation-nestjs-core`** : 0.73.1 déclare NestJS `<12` ; la prise en charge de
  NestJS 12 a été fusionnée puis retirée (open-telemetry/opentelemetry-js-contrib#3836).
- **`@opentelemetry/instrumentation-fastify`** : dépréciée au profit de `@fastify/otel`.
- **Reprendre `x-request-id`** : un identifiant choisi par l'appelant qui n'est pas celui de la trace ;
  l'application propage `traceparent`.
- **En-tête `traceresponse`** : absent de toute version publiée de Trace Context ; le brouillon de la
  version 3 le remplace par `Server-Timing`.
- **`@nestjs/terminus`** : une seule vérification, `select 1` avec délai, n'a pas besoin d'un module.
- **Option `autoLogging.ignore` de `pino-http`** : sous le middleware de NestJS, `req.url` vaut `/`.
- **`--experimental-loader`** : avertissement à chaque démarrage, inutile pour les quatre
  instrumentations retenues.
- **Transaction passée en argument jusqu'aux dépôts** : l'intercepteur de la clé d'idempotence, qui ouvre
  la transaction de la commande (section « Clé d'idempotence »), devrait la transmettre au gestionnaire ;
  la `sync_version` de la transaction (section « Suivi des changements ») devrait suivre le même chemin.
- **`@nestjs-cls/transactional` et son adaptateur Drizzle** : aucun point d'appel au début d'une
  transaction pour le `set_config`, sinon en remplaçant `optionsFactory` dans une sous-classe de
  l'adaptateur ; principal lu depuis un contexte rempli par le guard ; une méthode `@Transactional` lève
  hors d'un module Nest initialisé. Ses modes de propagation au-delà de « rejoindre » (`RequiresNew`,
  `Nested`) ne servent pas.
- **`drizzle-transaction-wrapper`** : version 0.1.2, aucun point d'appel non plus, et son `package.json`
  désigne des types absents du paquet.
- **`nest-drizzle-native`** : déclare NestJS `^11`.

## Création de recette

Décidé le 2026-12-11.

### Contexte

L'écran de création de recette de l'application est construit, mais aucune route du contrat n'écrit de
recette. Le formulaire choisit des ingrédients, des unités et un type de plat ; les modes de cuisson
existent en base sans figurer dans le formulaire ni dans les maquettes.

### Décision

| Sujet              | Comportement                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| Route              | `POST /recipes` : la recette appartient au catalogue, où son auteur la modifie. `GET /me/recipes` reste une liste. |
| Identifiant        | Proposé par le client (section « Identifiants proposés par le client ») : 201, 200 au rejeu, 409 `id-conflict`. |
| Ingrédients        | Existants, ou créés avant par `POST /ingredients` (section « Création d'ingrédient »). Unité parmi celles de l'ingrédient. |
| Photo              | Envoyée avant la recette, qui la prend par `photoId` (section « Photos »).                         |
| Modes de cuisson   | Ni lus ni écrits.                                                                                  |
| Envoi              | Mutation en ligne, sans file hors ligne ; l'identifiant client rend un nouvel essai sans risque.  |

### Mise en œuvre

Corps `CreateRecipe`, en `z.strictObject` : un champ inconnu, `photoUrl` compris, est refusé en 422.

| Champ                          | Règle                                                                                  |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `id`                           | Facultatif : `clientIdSchema` (`src/common/zod/client-id-schema.ts`).                  |
| `title`                        | Sans les espaces autour, 1 à 200 caractères.                                           |
| `description`                  | Facultative, 5 000 caractères au plus ; vide, elle est absente.                         |
| `servings`                     | Entier de 1 à 100.                                                                     |
| `prepDuration`, `cookDuration` | Facultatives (`durationSchema`) ; absentes, `PT0S`.                                    |
| `difficulty`                   | Entier de 1 à 5.                                                                       |
| `dishTypeCode`                 | Obligatoire : code d'un type de plat (section « Classement des recettes »).            |
| `photoId`                      | Facultatif : une photo envoyée par l'auteur, sur aucune autre recette.                 |
| `ingredients`                  | `{ ingredientId, quantity, unitCode }`, 100 au plus, un ingrédient une fois. `quantity` est arrondie à deux décimales, puis doit rester positive. |
| `steps`                        | `{ instruction, duration }`, 100 au plus ; `instruction` de 1 à 2 000 caractères.       |

Ni ingrédient ni étape ne sont obligatoires, comme dans le formulaire. Les listes gardent leur ordre :
`position` vaut le rang plus 1.

La réponse `Recipe` porte la ligne et ses composantes (`ingredients` et `steps` dans leur ordre) et son auteur (`authorId`) ; l'`ETag` porte la `version`.

Dans une seule transaction (`Transactions.write`) :

1. Si l'`id` est déjà celui d'une recette, elle est rendue : 200 si elle est de l'appelant, 409 `id-conflict`
   sinon. Un rejeu ne revérifie pas les références.
2. Les références sont lues : ingrédients, unités et types de plat non retirés, photo. Chaque
   référence absente est une erreur de la 422 `validation-failed`, avec son pointeur
   (`/ingredients/2/unitCode`, `/dishTypeCode`, `/photoId`) ; rien n'est inséré.
3. `insert … on conflict (id) do nothing returning id`. Sans ligne renvoyée, une autre requête a pris l'`id`
   depuis l'étape 1 : même réponse qu'à l'étape 1.
4. Les composantes sont insérées, puis le document est relu pour la réponse.

Les références sont vérifiées avant l'insertion : PostgreSQL vérifie une clé étrangère à la fin de l'instruction,
et un type de plat inconnu ferait échouer l'insertion en 500.

Une clé étrangère ne peut plus échouer après l'étape 2 : les ingrédients ne sont jamais supprimés, les
unités et types de plat sont retirés, pas supprimés.

Nest envoie le résultat d'un handler avec le statut fixe de la route, même après `reply.status()` en mode
`passthrough` : le contrôleur envoie donc lui-même la réponse (`@Res()`), après `recipeSchema.parse`.

### À différer

| Sujet                         | Déclencheur                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Modes de cuisson              | Leur place dans le formulaire et les maquettes.                                   |
| File hors ligne               | La file de mutations persistée (section « Résolution des conflits »).             |

## Consultation de recette

Décidé le 2026-12-11.

### Contexte

L'écran de détail d'une recette est construit dans l'application, mais aucune route ne sert une recette. Il
affiche les noms des ingrédients, les unités et le type de plat, alors que la représentation `Recipe` n'en porte
que les identifiants (section « Concurrence et cache »).

### Décision

| Sujet                      | Comportement                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Route                      | `GET /recipes/{id}` (`getRecipe`) : toute session lit une recette, quel que soit son auteur (section « Autorisation »). |
| Réponse                    | `Recipe`, la représentation de la création, avec la `version` en `ETag`.                           |
| Refus                      | Absente ou supprimée : 404 générique. Un `id` qui n'est pas un UUID : 422 sur le paramètre `id`.   |
| Noms                       | L'application lit les ingrédients de la recette par `GET /ingredients?ids=…` (section « Référentiels »), les unités et les types de plat par leurs listes. |
| Note                       | Absente de `Recipe` : la note moyenne n'est pas couverte par la `version`. L'application la lit par `GET /me/recipes/{recipeId}/rating` (section « Avis »). |
| Modifier, supprimer        | `PATCH` et `DELETE /recipes/{id}` (section « Modification et suppression de recette »).            |
| Mode cuisine               | Progression enregistrée par session de cuisine (section « Mode cuisine »).                         |
| Unité ou type retiré       | L'unité s'affiche par son `code`, le type de plat est omis.                                        |

### Mise en œuvre

`Transactions.read` ouvre une transaction `repeatable read` en lecture seule : la racine et les composantes
viennent du même instantané. En `read committed`, chaque requête voit l'état de la base à son propre départ,
et une écriture entre deux requêtes donnerait un document que sa `version` ne décrit pas. `findDocument` lit
par `Transactions.current`, comme pendant une création ; une écriture lancée dans un `read` échoue.

Le statut de la route est fixe : le contrôleur pose l'`ETag` avec `@Res({ passthrough: true })` et rend la
recette, que le sérialiseur filtre.

### À différer

| Sujet                         | Déclencheur                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Unités et types de plat retirés | Le premier retrait : leurs listes les incluent avec un champ `retired`, que le formulaire filtre. |

## Modification et suppression de recette

Décidé le 2026-12-21.

### Contexte

L'écran de détail propose « Modifier la recette » et « Supprimer la recette » quand on lui passe ces actions, et
le formulaire se pré-remplit pour une modification. Aucune route n'écrivait une recette existante, et
l'application ne savait pas si l'appelant en était l'auteur.

### Décision

| Sujet     | Comportement                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Modifier  | `PATCH /recipes/{id}` (`updateRecipe`), corps `RecipePatch` en `application/merge-patch+json`, `If-Match` obligatoire (section « Concurrence et cache »). 200 avec la recette et son nouvel `ETag`. |
| Supprimer | `DELETE /recipes/{id}` (`deleteRecipe`), sans `If-Match` : `deleted_at = now()`, 204. Une recette déjà supprimée : 204. |
| Refus     | Absente : 404. Supprimée : 404 au `PATCH`. Autre auteur : 403 `recipe-author-required`, même pour un patch qui ne change rien. Version dépassée : 412. Sans `If-Match` ou avec `*` : 428. |
| Auteur    | `Recipe` porte `authorId`. `GET /me` (`getCurrentUser`) rend `{ id }`, lu sur la session ; l'application compare les deux. |
| Rejeu     | Un patch qui ne change rien rend la recette telle qu'elle est, avec son `ETag`, sans écrire ni changer la version, quelle que soit la version citée. |

| Membre de `RecipePatch`               | Règle                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------- |
| Absent                                | Gardé.                                                                 |
| `title`, `servings`, `difficulty`, `dishTypeCode` | Règles de `CreateRecipe` ; `null` refusé en 422.           |
| `description`                         | `null` ou vide : `null`.                                               |
| `prepDuration`, `cookDuration`        | `null` : `PT0S`.                                                       |
| `ingredients`, `steps`                | Remplacent la liste entière ; règles de `CreateRecipe`.                |
| `photoId`                             | `null` retire la photo ; règle de `CreateRecipe` (section « Photos »). |
| `id`, `photoUrl`, autre membre        | Refusés en 422.                                                        |

`authorId` est couvert par la version : `created_by_user_id` ne change jamais. Un booléen « l'appelant est
l'auteur » dans la réponse aurait donné à deux appelants deux réponses différentes sous le même ETag fort,
ce que la définition d'un validateur fort exclut (RFC 9110 §8.8.1).

### Mise en œuvre

Dans une seule transaction (`Transactions.write`) :

1. `findDocument` ; absente ou supprimée : 404.
2. `requireAuthor` : 403.
3. Les membres du patch sont mis sous la forme de `Recipe` : durées et quantités comme
   la base les relit. Si `isAlreadyApplied`, la recette est rendue telle qu'elle est.
4. Version absente de `If-Match` : 412.
5. Seules les références du patch, listes, `dishTypeCode` et `photoId`, sont vérifiées (422 avec pointeur) : une liste absente du patch
   garde ses références, même retirées depuis.
6. `update recipe set …, version = version + 1 where id = $1 and version = $2 returning version` ; aucune
   ligne : 412.
7. Les listes du patch sont effacées puis réinsérées ; `recipe_cooking_method` n'est pas touché. La photo
   remplacée ou retirée est effacée.
8. Le document est relu pour la réponse.

`durationSchema` ramène une durée à la forme que relit une colonne `interval` : semaines en jours, temps
jusqu'aux heures, tronqué à la microseconde (`PT90M` devient `PT1H30M`). Sans cela, le rejeu d'un formulaire
dont les durées sont envoyées en minutes ne serait pas reconnu. Les tests du dépôt comparent cette forme à
celle que relit PostgreSQL.

La suppression écrit `deleted_at = now() where id = $1 and deleted_at is null` : une recette déjà supprimée
garde la date de sa première suppression. Sa photo est effacée. La version ne change pas : une recette supprimée n'est plus servie.

| Fichier                                   | Rôle                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `src/concurrency/`                        | `ifMatch`, `applyMergePatch` et `isAlreadyApplied`, `toEtag` (section « Concurrence et cache »). |
| `src/common/http/http-conventions.ts`     | Parser Merge Patch, `no-store` et en-têtes de sécurité, pour l'application et ses tests. |
| `src/recipes/recipe-policy.ts`            | `requireAuthor` (section « Autorisation »).                           |
| `src/users/me.controller.ts`              | `GET /me` : id, prénom et adresse de l'appelant.                      |

`GET /me` déclare la 401 `authentication-required` : c'est sa seule 4xx, et la règle `operation-4xx-response`
de Redocly en demande une par opération.

`POST /sessions/passkey-options` n'en a aucune : la route est publique et ne reçoit rien. C'est la seule exception
à cette règle, dans `.redocly.lint-ignore.yaml`.

### Comportement vérifié

Appels sur l'application, PostgreSQL 18, derrière un guard de développement, remplacé depuis par `SessionGuard` :

| Cas                                                   | Résultat                                             |
| ----------------------------------------------------- | ---------------------------------------------------- |
| `GET /me`                                             | 200, `{ id }` de l'utilisateur de développement      |
| `PATCH` sans `If-Match` et corps invalide ; `If-Match: *` | 428 `about:blank`                                |
| `If-Match: "1"`, `cookDuration: "PT90M"`              | 200, `ETag: "2"`, `cookDuration: "PT1H30M"`          |
| Même requête rejouée avec `"1"`                       | 200, `ETag: "2"`                                     |
| `"1"` avec une autre valeur ; `W/"2"`                 | 412 `about:blank`                                    |
| `"1", "2"`, `cookDuration: null` et `steps`           | 200, `ETag: "3"`, `cookDuration: "PT0S"`             |
| `difficulty: null` ; ingrédient inconnu               | 422, pointeurs `/difficulty`, `/ingredients/0/ingredientId` |
| `PATCH` ou `DELETE` sur la recette d'un autre auteur  | 403 `recipe-author-required`                         |
| `DELETE`, puis de nouveau                             | 204, 204 ; la recette sort de `/me/recipes`          |
| `GET` ou `PATCH` d'une recette supprimée ; `DELETE` d'un identifiant inconnu | 404                           |
| Toutes ces réponses                                   | `Cache-Control: no-store`                            |

### À différer

| Sujet                       | Déclencheur                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `If-Match` sur `DELETE`     | Une recette modifiable par plusieurs personnes : une suppression ne devrait plus ignorer une modification qu'elle n'a pas vue. |
| 401 dans le contrat         | `SessionGuard` : déclarer la 401 sur toutes les opérations, pas seulement `GET /me`. |

### Conséquences

- L'application peut envoyer tout le formulaire comme patch : les membres inchangés ne changent rien, et le
  rejeu d'une réponse perdue rend 200.
- Pour effacer une durée ou la description, l'application envoie `null` : un membre absent est gardé.
- Une recette supprimée disparaît de `/me/recipes` et de `GET /recipes/{id}` ; le planning garde sa référence
  (section « Résolution des conflits »).

## Recherche de recettes

Décidé le 2026-12-21.

### Contexte

L'écran Search affiche des résultats, un nombre de recettes et trois tris (Pertinence, Plus rapides, Mieux
notées), mais l'API ne cherchait pas dans les recettes. La recherche doit tolérer une faute de frappe, un mot
incomplet et l'absence d'accents.

### Décision

`GET /recipes` (`searchRecipes`) cherche dans les recettes non supprimées, de tous les auteurs.

| Paramètre         | Règle                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `q`               | Sans les espaces autour, 1 à 100 caractères. `%`, `_` et `\` s'y cherchent tels quels. Facultatif (section « Filtres de recherche »). |
| `sort`            | `RELEVANCE` (par défaut), `DURATION` ou `RATING` (`RecipeSort`).                               |
| `cursor`, `limit` | Pagination des collections. Le curseur porte les critères et `sort` : présenté avec d'autres valeurs, il est refusé en 422. |

| Sujet        | Règle                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Correspondance | Le titre ressemble à `q` (`unaccent(q) <% unaccent(title)`, seuil `pg_trgm.word_similarity_threshold`, 0,6 par défaut), ou le titre ou la description contient `q`, sans casse ni accents. |
| `RELEVANCE`  | `word_similarity(unaccent(q), unaccent(title))` décroissant, puis `(title, id)`. Une recette trouvée par sa seule description a un score faible. |
| `DURATION`   | `prep_duration + cook_duration` croissant, puis `id`.                                          |
| `RATING`     | Note moyenne décroissante, recettes sans note en dernier, puis `id`.                           |
| Réponse      | `RecipeSearchPage` : `items` en `RecipeSearchItem` (un `RecipeSummary` et `missingIngredientCount`), `nextCursor`, et `total`, le nombre de recettes trouvées sur toutes les pages. |

La ressemblance ne porte que sur le titre : sur une description longue, un passage ressemble plus souvent à
`q` par hasard.

### Mise en œuvre

`RecipeSearchRepository` (`src/recipes/recipe-search.repository.ts`) lit une page et compte les recettes du même
filtre ; `RecipeSearchService` lance les deux requêtes ensemble. La position du curseur est celle de la dernière
ligne dans l'ordre du tri : `(score, title, id)`, `(durée totale, id)` ou `(note moyenne, id)`. Le score, un
`real`, revient du JSON sous la même valeur : PostgreSQL l'écrit sous sa forme la plus courte qui se relit
à l'identique, et la comparaison le relit en `real`.

`wordSimilar` (`<%`) et `wordSimilarity` rejoignent `drizzle-pg-dialect/word-similarity/word-similarity`.
`recipeSummarySelection` et `toRecipeSummary` (`src/recipes/recipe-summary-selection.ts`) servent à
`GET /me/recipes` et à la recherche.

### Comportement vérifié

Appels sur l'application, PostgreSQL 18.7, base de développement :

| Cas                                                   | Résultat                                             |
| ----------------------------------------------------- | ---------------------------------------------------- |
| `bourguigon`, `curry lentille`                        | « Bœuf bourguignon », « Curry de lentilles corail »  |
| `veloute` ; `ta`                                      | Les quatre « Velouté de potimarron » ; « Tarte aux poireaux » |
| `poirau`                                              | Rien : 0,57 contre « Tarte aux poireaux », sous le seuil |
| `q=e&limit=2`, puis son curseur                       | `total` 9 ; les deux pages se suivent sans doublon   |
| `DURATION` ; `RATING`                                 | De 15 min à 3 h 30 ; 4,5, 4, 3, puis les recettes sans note |
| Curseur présenté avec un autre `sort` ou un autre `q` | 422                                                  |
| Sans `q` ; `q` d'espaces ; `sort=NEWEST`              | 422, paramètre `q`, `q`, `sort`                      |
| Réponse                                               | `Cache-Control: no-store`                            |

Scores mesurés sur des titres d'exemple : `carbonarra` 0,75 contre « Spaghetti carbonara », `blanquete`
0,80, `basquaise poulet` 1 contre « Poulet basquaise » ; `creme` 0,50 contre « Crêpes test » et `pou` 0,50
contre « Tarte aux pommes », sous le seuil.

### À différer

| Sujet                                  | Déclencheur                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------- |
| Index de la recherche                  | Un catalogue assez grand pour que le parcours se voie : index trigramme sur une fonction `immutable` qui appelle `unaccent`, pour `recipe.title` comme pour `ingredient.name`. La requête garde `<%`, que l'index sert. |
| Note moyenne indexée                   | Un tri par note lent : colonne de moyenne entretenue par trigger.           |
| Ingrédients et types de plat dans `q`  | Des recherches qui ne trouvent pas une recette par ce qu'elle contient.     |

### Alternatives écartées

- **Sous-chaîne seule** : ne trouve ni une faute de frappe, ni un pluriel, ni des mots dans un autre ordre.
- **Recherche plein texte** (`ix_recipe_fulltext`) : trouve les pluriels et sert l'index, mais pas un mot
  incomplet, et ne tolère les accents absents qu'avec une configuration `unaccent` à créer.
- **Seuil de 0,5** : trouve `poirau`, mais aussi « Crêpes test » pour `creme`.
- **`word_similarity(…) >= 0.6`** au lieu de `<%` : même résultat, mais aucun index trigramme ne le servirait.

### Conséquences

- Une recherche sans index parcourt la table `recipe`.
- Un mot sans lettres communes avec le titre (« dessert » pour « Crème brûlée ») ne le trouve pas.
- La recherche d'ingrédients reste une recherche de sous-chaîne.

## Référentiels

Décidé le 2026-12-11. Révisé le 2026-12-23.

### Contexte

Le formulaire de recette choisit des unités, un type de plat et des ingrédients, que l'API ne servait pas.
Les tables `unit` et `dish_type` sont des référentiels (`kind:reference`, retirés et jamais supprimés) ;
`ingredient` est une entité, qu'un utilisateur peut créer (section « Création d'ingrédient »). Toute session les lit (section
« Autorisation »).

### Décision

| Route                                | Élément                                       | Filtre et tri                                         |
| ------------------------------------ | --------------------------------------------- | ----------------------------------------------------- |
| `GET /units` (`listUnits`)           | `abbreviation`, `code`, `dimension`, `label`, `system`, `toBase` | Non retirées, par `code`.          |
| `GET /dish-types` (`listDishTypes`)  | `code`, `label`, `rank`, `imageUrl`           | Non retirés, par `rank`.                              |
| `GET /aisle-kinds` (`listAisleKinds`) | `code`, `label`, `rank`, `defaultStorageLocationCode` | Non retirés, par `rank`.                   |
| `GET /storage-location-kinds` (`listStorageLocationKinds`) | `code`, `label`, `rank`  | Non retirés, par `rank`.                              |
| `GET /ingredients` (`listIngredients`) | `id`, `name`, `defaultAisleCode`, `defaultUnitCode`, `unitCodes` | Parmi `ids`, nom qui contient `q`, sans casse ni accents ; ceux qui commencent par `q` d'abord, puis par `(name, id)`. |

| Sujet        | Règle                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| Chemins      | À la racine, hors de `/me` : ces données n'appartiennent à aucun utilisateur.                          |
| Pagination   | Celle des collections (section « Conventions de ressource »).                                          |
| `q`          | Facultatif, sans les espaces autour, 100 caractères au plus ; absent, tous les ingrédients. `%`, `_` et `\` s'y cherchent tels quels. Le curseur porte `q` : présenté avec un autre `q`, il est refusé en 422. |
| `ids`        | Facultatif, répété pour chaque identifiant (`?ids=a&ids=b`), 1 à 100 UUID ; un identifiant inconnu est absent de la réponse. Le curseur porte une empreinte SHA-256 des identifiants triés et sans doublon : présenté avec d'autres `ids`, il est refusé en 422. |
| Abréviation  | Colonne `unit.abbreviation`, écrite après une quantité (« 200 g ») ; vide quand le libellé s'écrit en entier (« 2 pièces »). |
| Systèmes d'unités | `unit.system` : `METRIC` (g, kg, ml, cl, l), `US` (oz, lb, fl oz, cup), ou nul pour les unités des deux (cuillères, pincée, pièce). Une quantité est stockée dans l'unité où elle a été saisie ; l'application la convertit à l'affichage, par `toBase`, dans le système choisi sur l'appareil. |
| Facteurs     | `unit.to_base`, en grammes ou millilitres, exact pour les unités américaines (1 lb = 453,59237 g) : arrondi, 16 oz ne vaudraient plus 1 lb. Le `cup` et le `fl oz` sont américains, pas britanniques. |
| Langue       | Libellés en français.                                                                                  |
| Données      | Le script de développement (`yarn db:seed`) remplit les unités, rayons, emplacements, types de plat et ingrédients, avec des valeurs nutritionnelles indicatives et leurs unités. |

### Mise en œuvre

Un module par ressource : `units`, `dish-types`, `ingredients`. Chacun a son dépôt, son service et son
contrôleur, sur le modèle de `GET /me/recipes`. `PageCursors` (`src/common/api/page-cursors.ts`) lit la
position d'un curseur contre un schéma Zod et écrit celle de la dernière ligne d'une page ; chaque module
le fournit.

La position de la recherche d'ingrédients est `(id, isPrefix, name, q)`, où `isPrefix` est calculé par la
requête :

```ts title="Position de la recherche d'ingrédients"
const prefixMatch = ilike(unaccentedName, unaccent(startsWithPattern(text)))
const afterPosition = after === undefined
  ? undefined
  : or(lt(prefixMatch, after.isPrefix), and(eq(prefixMatch, after.isPrefix), afterName))
```

`startsWithPattern` rejoint `containsPattern` dans `drizzle-pg-dialect/like/like`.

### Conséquences

- L'index trigramme d'`ingredient` porte sur `name`, pas sur `unaccent(name)` : la recherche parcourt la
  table.
- Les unités et les types de plat tiennent sur une page ; le client suit quand même `nextCursor`.
- Un environnement sans `yarn db:seed` n'a aucun référentiel.
- La base est créée en ICU `und` (`POSTGRES_INITDB_ARGS` dans `docker-compose.yml`) : un ordre neutre,
  celui de la racine du CLDR, identique à `fr-x-icu` sur des textes français (« Économique » entre
  « Dessert » et « Entrée »). Il ne suit pas les règles propres à d'autres langues : en espagnol, `ñ` vient
  après `n` ; en suédois, `å` et `ö` après `z`.
- Le fournisseur de locale d'une base existante ne change pas (`alter database` le refuse) : il faut la
  recréer.
- Une mise à jour de la bibliothèque ICU peut changer l'ordre et demander de reconstruire les index sur du
  texte.

### À différer

| Sujet                                   | Déclencheur                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------- |
| Référentiels en production              | Le premier déploiement : migration de données ou autre mécanisme pour les unités, rayons et types de plat. |
| Tri par langue                          | Une langue d'interface autre que le français. La langue de l'utilisateur choisit une collation dans une liste fermée (`es` → `es-x-icu`…), appliquée au tri et aux comparaisons du curseur par un helper `collate` de `drizzle-pg-dialect` ; le curseur porte la langue. Un tri dans une autre collation que celle de la colonne n'utilise pas son index B-tree. |
| Traduction des libellés                 | Une langue d'interface autre que le français.                               |
| Index de la recherche d'ingrédients     | Un catalogue assez grand pour que le parcours se voie : index sur une fonction `immutable` qui appelle `unaccent`. |

### Alternatives écartées

- **Stocker toute quantité en métrique, convertie à la saisie** : « 8 oz » relu et réenregistré dériverait d'un arrondi
  à l'autre.
- **Convertir dans l'API selon un paramètre** : l'application affiche aussi ses données hors ligne, et le réglage ne vit
  que sur l'appareil.
- **Abréviation déduite du `code`** : fausse pour `piece` et `tbsp`.
- **Un module commun aux trois ressources** : `ingredient` n'est pas un référentiel, et `catalog` désigne
  déjà `/recipes`.
- **Base créée en ICU `fr`** : ferait du français l'ordre de toutes les langues.
- **Collation par colonne** : une seule langue par colonne, et Drizzle ne sait pas la déclarer.
- **Tri par similarité trigramme** : un score décimal dans le curseur, pour un gain invisible sur un petit
  catalogue.

## Import des ingrédients

Décidé le 2026-12-30.

### Contexte

Le seed ne donne que quelques dizaines d'ingrédients, aux valeurs indicatives. `nutrition-data`, un dépôt privé à part,
réunit quatorze bases nutritionnelles publiques : environ 38 000 lignes, plats préparés et produits de marque compris.

### Décision

| Sujet            | Règle                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| Fichier          | `yarn export-food` l'écrit dans `nutrition-data`, `yarn db:import-ingredients <fichier>` le charge, après le seed. Un fichier invalide arrête l'import avant toute écriture. |
| Dépôt public     | Le fichier n'est jamais commité ici : certaines licences sont à confirmer, et une source impose le partage à l'identique. |
| Identité         | `ingredient.source_food_id`, la fiche dont viennent les valeurs (source, puis identifiant dans la source). Elle permet l'attribution et retrouve l'ingrédient à l'import suivant. |
| Fiche disparue   | L'ingrédient qui la portait est repris par la ligne du même nom. Sinon il reste : l'import ne supprime rien, une recette peut le citer. |
| Nom déjà pris    | Un ingrédient du seed ou d'un utilisateur garde son nom et ses valeurs, et la ligne est ignorée. La commande liste ces noms. |
| Fiche corrigée   | Un ingrédient corrigé dans l'administration (`curated_at`) garde ses valeurs et ses allergènes (section « Administration »). |
| Type             | `ingredient.kind` : `INGREDIENT`, `PREPARED` (plat préparé) ou `BRANDED` (produit de marque) ; nul quand il est inconnu. |
| Rayon et unités  | Déduits par `nutrition-data` de la catégorie de la source. L'ingrédient reçoit toutes les unités de ses types de mesure, comme par `POST /ingredients`. |
| Régime           | `diet_rank`, déduit par `nutrition-data` de la catégorie et du nom : aucune source ne le donne. Nul au moindre doute. |
| Allergènes       | Gluten et lactose, déduits de même. `ingredient_allergen.is_certain` est faux quand la présence est inconnue : la ligne existe, et le filtre écarte l'ingrédient. Une absence déduite n'a pas de ligne. |
| Valeurs inconnues | Nulles, jamais 0.                                                                                  |

### Conséquences

- **Régime et allergènes** : le doute écarte la recette des filtres (section « Préférences alimentaires dans la recherche »).
  Environ la moitié des lignes ont un régime, un gluten ou un lactose connu ; les plats et les marques, rarement.
- **Pas une garantie** : ces déductions viennent des noms et sont contrôlées par sondage. Ni les traces ni la recette d'un
  fabricant ne sont connues.
- Les allergènes d'un ingrédient importé sont remplacés à chaque import. Ceux du seed et des utilisateurs ne changent pas.
- `GET /ingredients` ne renvoie ni le type ni la source : plats et marques sont proposés comme les autres.
- La recherche parcourt la table : environ 45 ms pour 38 000 ingrédients sur une machine de développement.
- Le premier import dure environ 30 secondes, le suivant 12.

### À différer

| Sujet                                    | Déclencheur                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| Distinguer « contient » et « peut contenir » à l'écran | Un écran qui affiche les allergènes d'un ingrédient. |
| Attribution des sources dans l'application | Avant d'afficher des valeurs nutritionnelles, ou d'ouvrir l'application au public. |
| Ingrédients avant plats et marques dans la recherche | Des propositions encombrées par les plats et les marques.    |

### Alternatives écartées

- **Données dans une migration ou dans le seed** : elles seraient publiées avec le dépôt et les images Docker.
- **Compléter les ingrédients du seed par leur nom** : « Beurre » peut désigner plusieurs fiches ; le rapprochement demande
  une relecture.

## Classement des recettes

Décidé le 2026-12-21.

### Contexte

La table `category` mélangeait deux dimensions, distinguées par `kind` : les types de plat (`DISH_TYPE` :
Apéritif, Entrée, Plat, Dessert, Petit-déjeuner) et des étiquettes (`TAG` : Végétarien, Rapide,
Réconfortant, Économique, De saison). Une recette pouvait en porter vingt par `recipe_category`. Le planning
ordonne les recettes d'un créneau par leur type de plat (section « Planning ») : il en faut un seul par
recette, et la base ne peut pas l'imposer à une partie seulement des lignes d'une table de liaison.

### Décision

Chaque dimension a sa colonne ou sa table, selon sa cardinalité et son ensemble de valeurs. Ce qui se
calcule n'est pas enregistré.

| Dimension                            | Forme                                                                        | État      |
| ------------------------------------ | ---------------------------------------------------------------------------- | --------- |
| Type de plat                         | Une valeur obligatoire, référentiel `dish_type`                              | Existe    |
| Régime (vegan, végétarien…)          | Calculé : le plus haut `diet_rank` des ingrédients                           | Existe    |
| Allergènes                           | Calculés : ceux des ingrédients (`ingredient_allergen`)                      | Existe    |
| Rapide                               | Calculé : durée totale, servie par `ix_recipe_total_duration`                | Existe    |
| Difficulté                           | Saisie, de 1 à 5                                                             | Existe    |
| Modes de cuisson                     | Plusieurs, référentiel `cooking_method` (`recipe_cooking_method`)            | Existe    |
| De saison                            | Calculé : les mois communs à ses ingrédients saisonniers (section « Saisons ») | Existe    |
| Cuisine, étiquettes subjectives      | « À différer »                                                               | —         |

| Type de plat   | `code`      | `rank` |
| -------------- | ----------- | ------ |
| Entrée         | `STARTER`   | 10     |
| Plat           | `MAIN`      | 20     |
| Dessert        | `DESSERT`   | 30     |
| Petit-déjeuner | `BREAKFAST` | 40     |
| En-cas         | `SNACK`     | 50     |

`rank` ordonne les repas d'un créneau. Ses valeurs vont de 10 en 10 : un nouveau type s'insère entre deux
autres sans renuméroter.

### Mise en œuvre

```ts title="Référentiel des types de plat"
// src/database/schema/dish-type-table.ts
import { integer, text, unique } from 'drizzle-orm/pg-core'

import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

export const dishTypeTable = pgReferenceTable(
  'dish_type',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
    // Order of meals within a meal plan slot.
    rank: integer('rank').notNull(),
    photoId: uuid('photo_id'),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.rank)).on(table.rank)]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.photoId], onDelete: 'set null', references: [photoTable.id] }]
    },
    key: (table) => {
      return [table.code]
    },
  },
)
```

- `recipe` reçoit `dishTypeCode: text('dish_type_code').notNull()`, clé étrangère vers `dish_type.code`.
- `category`, `recipe_category`, `category_kind` et le module `categories` sont supprimés.
- API : `GET /dish-types` (section « Référentiels ») ; `dishTypeCode` dans `CreateRecipe`, `RecipePatch` et
  `Recipe` (sections « Création de recette » et « Modification et suppression de recette »).
- Application : le choix des catégories devient un choix unique parmi les types de plat non retirés ; les
  tuiles de Search montrent `imageUrl` quand il existe. La maquette du formulaire (Food — App, `FIGMA.md`) est reprise avant
  le code.

### Conséquences

- Ajouter un type de plat est une ligne de référentiel : ni migration, ni nouvelle version de l'application,
  qui lit la liste.
- Changer le type d'une recette change sa place dans tous les plannings qui l'utilisent, semaines passées
  comprises.
- Une contrainte `unique` non différable est vérifiée par PostgreSQL « immediately whenever a row is inserted
  or modified » : échanger deux rangs passe par un rang libre, en deux temps.
- Un type retiré reste sur ses recettes ; le formulaire ne le propose plus.
- L'Apéritif du seed disparaît.
- Écrit le 2026-12-21 : référentiel, route, `dishTypeCode` dans l'API et choix unique dans le formulaire ;
  le détail affiche le type sur la photo, sans le type retiré.
- Écrit le 2026-12-23 : les tuiles de Search lisent les types de plat, sans photo quand `imageUrl` est `null` ;
  une tuile lance la recherche de son type (section « Recherches récentes », « Côté application »).

### À différer

| Sujet                                   | Déclencheur                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------- |
| Cuisine (française, italienne…)         | Un filtre ou une tuile par cuisine : une valeur par recette, référentiel.   |
| Étiquettes subjectives (Réconfortant, Économique) | Un besoin de recherche ; Économique demande des prix pour être calculé. |
| Ordre des types propre à l'utilisateur  | Un utilisateur qui réordonne les types : table par utilisateur en clés fractionnaires (section « Résolution des conflits », « Ordre manuel ») ; `rank` reste l'ordre par défaut. |

### Alternatives écartées

- **Enum PostgreSQL** : ajouter un type demanderait une migration, un enum ouvert dans le contrat et une
  nouvelle version de l'application pour son libellé et son rang.
- **Plusieurs catégories par recette, comme Mealie** : rien n'y distingue une catégorie d'une étiquette, et
  une recette Entrée et Plat n'a pas de place dans un créneau.
- **Un référentiel `category` avec un `kind`** : l'unicité du type de plat ne s'impose pas en base.
- **Type de plat choisi pour chaque repas planifié** : une saisie de plus à chaque ajout au planning.
- **`rank` en clés fractionnaires** : elles servent les ordres modifiés hors ligne sur plusieurs appareils ;
  le référentiel n'est écrit que par son chargement, et paierait une collation `C`, une validation et des
  rangs illisibles dans le seed.
- **Type `OTHER`** : chaque type a son rang.

## Planning

Décidé le 2026-12-21.

### Contexte

Un créneau (date, midi ou soir) ne recevait qu'une recette : l'API écrivait par
`PUT /me/meal-plan/{date}/{meal}`, l'application affichait un `MealSlot` plein ou vide. La table
`meal_plan_entry` acceptait déjà plusieurs lignes par créneau, ordonnées par une `position` entière.

### Décision

| Sujet              | Comportement                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Créneau            | Plusieurs repas planifiés, chacun avec sa recette et ses portions.                             |
| Ordre              | `rank` du type de plat de la recette, puis ordre d'ajout : l'`id`, un UUIDv7.                  |
| Ajouter            | `POST /me/meal-plan-entries`, identifiant client (section « Identifiants proposés par le client »). |
| Déplacer, portions | `PATCH /me/meal-plan-entries/{id}` avec `changedAt` : `date` et `slot` ensemble, sous un horodatage ; `servings` sous un autre. Vers un créneau occupé, le repas rejoint les autres. |
| Retirer            | `DELETE /me/meal-plan-entries/{id}`, suppression logique.                                      |
| Lire               | `GET /me/meal-plan-entries?from=…&to=…`, 31 jours au plus, paginée ; chaque repas porte le résumé de sa recette et `recipeArchived`. |
| Création           | Ses horodatages valent l'instant de son UUIDv7, plafonné à l'heure du serveur : un changement fait hors ligne après elle l'emporte sur son rejeu. |
| Remplir            | L'application choisit les recettes et envoie un `POST /me/meal-plan-entries` par créneau (« Remplir avec des plats »). |
| Repas introuvable  | Supprimé ou d'un autre utilisateur : 404 sur `PATCH`, `DELETE` et le rejeu d'une création. Un `DELETE` rejoué par son auteur : 204. |

### Mise en œuvre

`position` est supprimée de `meal_plan_entry` ; le commentaire de `slot` devient :

```ts title="Commentaire de slot"
    // Within a slot, meals are ordered by their recipe's dish type rank, then by creation (UUIDv7 `id`).
    slot: mealSlotEnum('slot').notNull(),
```

`meal_plan_entry` reçoit `placement_changed_at`, `servings_changed_at` et `deleted_at`.

Les lectures trient par `date, slot, dish_type.rank, meal_plan_entry.id`, par jointure sur `recipe` puis
`dish_type`, les types de plat retirés en dernier, comme dans l'application.

Quand elle écrira hors ligne, l'application appliquera le même ordre, repas créés hors ligne compris, avec
les rangs de `GET /dish-types` en cache :

```ts title="Ordre des repas d'un créneau"
// Meals of a slot, by their recipe's dish type rank, then in the order they were added (UUIDv7 ids).
const mealsAt = (meals: PlannedMeal[], date: Temporal.PlainDate, meal: Meal, ranks: ReadonlyMap<string, number>) => {
  const rankOf = ({ recipe }: PlannedMeal) => {
    return ranks.get(recipe.dishTypeCode) ?? Number.MAX_SAFE_INTEGER
  }

  return meals
    .filter((planned) => {
      return planned.meal === meal && planned.date.equals(date)
    })
    .toSorted((first, second) => {
      return (rankOf(first) - rankOf(second)) || first.id.localeCompare(second.id)
    })
}
```

`mealsAt` remplace `mealAt` ; `RecipeSummary` reçoit `dishTypeCode`. Tant que ses écritures partent en ligne,
l'application garde l'ordre de l'API et relit la semaine après chacune. `MealSlot` affiche les repas du créneau, chacun avec ses actions, suivis d'un
« Ajouter » toujours visible ; sa maquette (Food — App) est reprise avant le code.

### Conséquences

- Un type de plat retiré, absent de la liste en cache, place ses repas en fin de créneau.
- `shopping_item_source` et `cooking_session` désignent un repas par son `id` : inchangées.
- La base locale suit le schéma par un `.drizzle` régénéré, tant qu'aucune base n'a de vraies données.
- API écrite le 2026-12-21 et vérifiée par ses tests e2e ; application branchée le 2026-12-21 (onglet
  Planning, « Planifier » du Recipe detail). Portions, changement de jour et retrait s'affichent avant la
  réponse et reviennent en arrière si l'API refuse ; un ajout attend la réponse.
- « Annuler » après un retrait crée un nouveau repas (même recette, jour, repas et portions) : un repas
  supprimé ne revient jamais, et aucune route de restauration n'est nécessaire.

### Remplir avec des plats

Écrit le 2026-12-28, dans l'application seule. Le bouton planifie une recette de type Plat (`MAIN`) dans chaque
créneau de la semaine affichée qui n'en a pas, à partir d'aujourd'hui ; un créneau qui n'a qu'une entrée ou un
dessert en reçoit une.

| Sujet    | Comportement                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------- |
| Choix    | Au hasard parmi les résultats de `GET /recipes` avec les préférences de recherche du compte, celles dont partent aussi Search et la feuille du créneau. |
| Saison   | Si les préférences filtrent par saison, le mois est celui du repas, pas le mois en cours.                 |
| Doublons | Aucune recette deux fois dans la semaine, repas déjà planifiés compris ; faute de recettes, des créneaux restent vides et le Toast le dit. |
| Portions | Celles du Compte, par défaut.                                                                             |
| Annuler  | Le Toast retire tous les repas ajoutés.                                                                   |
| Échec    | Les repas créés restent ; appuyer à nouveau ne remplit que les créneaux encore sans plat.                 |

L'application lit toutes les pages de la recherche pour tirer au hasard : une route qui tire les recettes côté
serveur la remplacera quand le catalogue aura des milliers de plats.

### À différer

| Sujet                          | Déclencheur                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| Delta du planning (`sync_version`, `/me/changes`) | La synchronisation par delta (section « Suivi des changements »). |
| Écritures du planning hors ligne et ordre calculé par l'application (`mealsAt` par rang) | La file d'écritures hors ligne de l'application. |

### Alternatives écartées

- **Clé naturelle (utilisateur, date, repas)** : un `PUT` sur le créneau ne désigne plus une recette.
- **Ordre manuel dans le créneau** : l'ordre Entrée, Plat, Dessert se déduit des recettes.
- **`position` entière** : les règles d'ordre manuel demandent des clés fractionnaires, et aucun ordre
  manuel n'est retenu.

## Liste de courses

Décidé le 2026-12-21.

### Contexte

Les tables `shopping_item` et `shopping_item_source` stockaient une liste calculée (un article par ingrédient,
avec sa quantité), qu'il aurait fallu recalculer à chaque changement du planning, d'une recette ou de la
période. Aucun code ne les utilisait.

### Décision

La liste est calculée à la lecture à partir des repas planifiés ; seul ce que l'utilisateur décide est stocké.

| Sujet              | Comportement                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Lire               | `GET /me/shopping-list?from=…&to=…`, 31 jours au plus, sans pagination : les repas de la période et les ajouts à la main. |
| Besoin d'un repas  | Quantité de la recette × portions du repas ÷ portions de la recette, convertie dans l'unité de l'utilisateur pour l'ingrédient (sinon celle de l'ingrédient). |
| Conversion         | Même dimension par `unit.to_base` ; sinon par les grammes (`ingredient_unit.grams_per_unit`, ou `to_base` d'une masse). Impossible : une ligne par unité. |
| Basiques           | `is_staple` : jamais acheté pour un repas planifié.                                            |
| Stock              | Les lots d'un ingrédient, convertis dans l'unité de sa ligne, couvrent les besoins des repas par date puis créneau : chaque besoin est affiché net de stock. Un lot sans quantité couvre tout ; un lot qui ne se convertit pas ne couvre rien. Un ajout à la main n'est jamais déduit. |
| Déjà en stock      | `stocked` : les ingrédients que les repas de la période demandent sans ligne dans la liste, couverts par le stock ou basiques, par nom, avec leur rayon. |
| Ranger             | `POST /me/shopping-list/put-away`, en une transaction : chaque article affiché devient un lot (UUIDv7 du client, rejeu sans effet, 409 sur un id d'un autre utilisateur) ; ses besoins cochés reviennent à `PENDING`, que le stock couvre désormais, et son ajout à la main coché est retiré. L'achat n'est pas compté deux fois. Emplacement ou unité inconnus : 422, ensemble. |
| Arrondi            | Vers le haut : à l'unité pour un dénombrement, au centième sinon.                              |
| Ordre              | `aisle_kind.rank`, puis nom, puis unité.                                                       |
| Statut d'une ligne | À acheter tant qu'un besoin n'est ni coché ni retiré, ou a grandi depuis ; dans le panier quand tous ses besoins restants sont cochés. |
| Cocher, retirer    | `PUT …/checked` et `PUT …/removed` reçoivent les besoins tels que l'application les a affichés (repas, quantité, unité) : chacun est couvert pour cette quantité. Un nouveau repas, ou des portions en plus, font revenir la ligne pour la seule différence. |
| Annuler            | `checked: false` ou `removed: false` remet à acheter les besoins dont le statut est celui qu'on annule. |
| Ajouter à la main  | `PUT …/added`, quantité et unité ensemble, ou aucune. L'ajout revient s'il avait été retiré.   |
| Concurrence        | Le changement le plus récent l'emporte, besoin par besoin ; `changedAt` est plafonné à l'heure du serveur. Les besoins des repas d'un autre utilisateur sont ignorés. |
| Réponses           | Les écritures répondent 204 : l'état d'une ligne dépend de la période, que l'application relit. Ingrédient inconnu : 404 ; unité inconnue : 422. |

### Mise en œuvre

- `shopping_item` : un état par (utilisateur, ingrédient), avec l'ajout à la main (`added`, sa quantité, son
  statut et leurs horodatages), sans version.
- `shopping_item_source` : la couverture du besoin d'un repas, avec la quantité vue et son horodatage ; clé
  (article, repas).
- `aisle_kind.rank`, unique, ordonne les rayons ; le script de développement le remplit.
- Le calcul (`computeShoppingList`) est une fonction pure, testée sans base.

### Conséquences

- Un repas déplacé hors de la période, ou retiré, sort de la liste sans écriture.
- Un repas supprimé garde ses couvertures, sans effet.
- La base locale suit le schéma par un `.drizzle` régénéré, tant qu'aucune base n'a de vraies données.
- API écrite le 2026-12-21 et vérifiée par ses tests e2e ; application branchée le 2026-12-21 (onglet
  Courses). Cocher, retirer, ajouter et « Ranger » s'affichent avant la réponse et disparaissent si l'API refuse
  (file de Courses, section « Hors ligne côté application »).
- « Annuler » après un retrait envoie `removed: false` avec les besoins affichés : l'article revient à sa
  place à la lecture suivante, la liste étant calculée.
- Déduction du stock et rangement écrits le 2026-12-22, application branchée le même jour ; le plus de
  « Déjà en stock » ajoute l'article à la main, sans quantité. Les écritures du stock et du planning relisent la liste.
- Cocher enregistre le besoin net de stock : si le stock baisse ensuite, l'article revient pour la différence.
- Un lot couvre les repas pour ce qu'il en reste après les retraits de fin de cuisine (section « Fin de cuisine ») ;
  un lot vide ne couvre plus rien.
- Un lot ajouté depuis l'onglet Stock pour un article coché, sans passer par « Ranger », compte avec la coche :
  si le besoin grandit ensuite, la différence n'est pas rachetée.

### À différer

| Sujet                          | Déclencheur                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| Rayons propres à l'utilisateur, changement de rayon d'un article | Les rayons de l'utilisateur (`user_aisle`). |
| Corriger la quantité d'un article calculé | Une règle pour une correction suivie d'un nouveau repas. |
| Période choisie par l'utilisateur, `user_settings.shopping_horizon` | Un réglage de la période dans l'application. |
| Vider le panier des ajouts cochés | Une action « Vider le panier » dessinée. |
| Delta de la liste (`sync_version`, `/me/changes`) | La synchronisation par delta (section « Suivi des changements »). |

### Alternatives écartées

- **Liste stockée (un article par ingrédient, recalculé)** : chaque changement du planning, d'une recette ou
  de la période demanderait un recalcul, et un article retiré pourrait revenir. Un ajout à la main reste
  stocké dans les deux cas.
- **Écritures qui renvoient la ligne** : sa quantité dépend de la période ; l'application relit la liste.

## Stock

Décidé le 2026-12-22.

### Contexte

`stock_item` stockait une quantité courante par lot, sans horodatage ni suppression logique, et renvoyait à
des emplacements propres à chaque utilisateur (`storage_location`). La section « Résolution des conflits »
calcule pourtant la quantité à partir du dernier comptage et des ajustements faits après lui. Aucun code
n'utilisait ces tables ; l'application gardait le stock en mémoire.

### Décision

| Sujet         | Comportement                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Lot           | Un ingrédient, une quantité et son unité (ou aucune, quantité inconnue), un emplacement, une date facultative. Un ingrédient peut avoir plusieurs lots. |
| Quantité      | `quantity` est le dernier comptage, daté par `quantity_changed_at`. Ce qui reste y ajoute les ajustements postérieurs (section « Fin de cuisine ») : c'est la règle « dernier comptage + ajustements suivants », sans table des comptages. |
| Lire          | `GET /me/stock-items`, paginé, par rang d'emplacement, nom d'ingrédient, puis id ; `quantity` est ce qui reste. Les lots retirés et les lots vides sont absents. |
| Ajouter       | `POST /me/stock-items` avec un UUIDv7 du client, comme un repas planifié : rejeu à 200, 409 sur un id d'un autre utilisateur, 404 sur un lot retiré. Ses changements datent de l'heure de son id. |
| Modifier      | `PATCH` avec `changedAt` : quantité et unité ensemble, emplacement, date. Chaque groupe garde le changement le plus récent ; `changedAt` est plafonné à l'heure du serveur. |
| Retirer       | `DELETE`, suppression logique ; rejeu à 204.                                                       |
| Basiques      | `user_ingredient_preference.is_staple` : `GET /me/staples` (par nom) et `PUT /me/ingredient-preferences/{ingredientId}/staple`, réponse 204. Un basique n'a pas de lot. |
| Emplacements  | Référentiel `storage_location_kind` (Frigo, Congélateur, Placard, Fruits et légumes), comme les rayons. `aisle_kind.default_storage_location_code` propose l'emplacement d'un article d'après son rayon. |
| Refus         | Ingrédient, emplacement ou unité inconnus : 422, ensemble ; un emplacement ou une unité retirés comptent comme inconnus. Lot d'un autre utilisateur ou retiré : 404. Ingrédient inconnu pour un basique : 404. |

### Mise en œuvre

- `stock_item` : `quantity` et `unit_code` facultatifs ensemble (contrainte), `quantity_changed_at`,
  `location_code` et `location_changed_at`, `best_before_changed_at`, `deleted_at`.
- `user_ingredient_preference.staple_changed_at`, nul avant le premier changement : la première écriture
  s'applique.
- Modules `stock` (lots et basiques) et `storage-location-kinds`, sur le modèle du planning et des rayons.
- `storage_location`, propre à l'utilisateur, reste en place sans usage.

### Conséquences

- Une quantité négative n'existe que par deux retraits simultanés hors du verrou, ce que le verrou des lots
  empêche ; un lot à zéro ou moins est absent des lectures.
- API écrite le 2026-12-22 et vérifiée par ses tests e2e ; application branchée le 2026-12-22 (onglet Stock).
  Les écritures s'affichent avant la réponse et reviennent en arrière si l'API refuse. La feuille d'un lot
  envoie ses changements en un `PATCH` à sa fermeture ; une quantité vide ou invalide envoie quantité et unité
  à `null`. Passer un lot en basique enregistre le basique, puis retire le lot. « Annuler » après un retrait
  recrée le lot sous un nouvel identifiant.
- `GET /ingredients` renvoie `defaultAisleCode` : l'application propose l'emplacement d'un nouvel article
  d'après le rayon de l'ingrédient, ou le Placard quand le rayon n'en a pas.

### À différer

| Sujet                          | Déclencheur                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| Emplacements propres à l'utilisateur (`storage_location`, ordre fractionnaire) | Des emplacements personnalisés dessinés. |
| Écritures hors ligne du stock  | La file d'écritures hors ligne de l'application.                   |

### Alternatives écartées

- **Table des comptages à côté des ajustements** : seul le dernier comptage compte ; la colonne et son
  horodatage le gardent.
- **Quantité en dernière écriture gagnante sans ajustements à venir** : deux appareils qui consomment le même
  lot hors ligne perdraient une consommation.
- **Emplacements propres à l'utilisateur dès maintenant** : l'application n'en dessine que quatre, fixes.

## Fin de cuisine

Décidé le 2026-12-22.

### Contexte

Le stock ne baissait que par un nouveau comptage : un lot restait compté pour les repas suivants, et la liste de
courses pouvait sous-estimer les achats. La règle « dernier comptage + ajustements suivants » (section
« Résolution des conflits ») et le report des ajustements (section « Stock ») attendaient le retrait du stock en
fin de cuisine. La feuille « Recette terminée » le dessine : les ingrédients en stock de la recette, cochés par
défaut, avec le retrait plafonné au stock, puis « Annuler » dans le Toast.

### Décision

| Sujet         | Comportement                                                                                       |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Aperçu        | `GET /me/recipe-stock/{recipeId}?servings=N` : pour chaque ingrédient de la recette, dans l'ordre de la recette, le besoin pour `N` portions, ce que le stock en contient et le retrait (le besoin, plafonné au stock), dans l'unité de la recette, au centième. La feuille « Recette terminée » n'en montre que les ingrédients en stock. Recette absente ou supprimée : 404. Le manque et la liste de courses : section « Recipe detail : stock et planning ». |
| Retrait       | `POST /me/stock-consumptions` : identifiant client, recette, `occurredAt` et, par ingrédient, la quantité et l'unité retirées. Rejeu à 200 sans nouveau retrait, 409 sur un id d'un autre utilisateur, 404 après annulation. |
| Répartition   | Chaque quantité est prise sur les lots de l'ingrédient par date limite la plus proche (sans date en dernier), puis du plus ancien, chacun jusqu'à ce qu'il en reste ; le surplus est ignoré. Elle est enregistrée dans l'unité de chaque lot, au millième. |
| Lots comptés  | Lots de quantité connue et dont l'unité se convertit (mêmes règles que la liste de courses). Un lot sans quantité, un basique ou un ingrédient absent du stock ne sont ni proposés ni retirés. |
| Annuler       | `DELETE /me/stock-consumptions/{id}` : les ajustements du retrait ne comptent plus, un lot vidé revient. Rejeu à 204 ; retrait d'un autre utilisateur : 404. |
| Ce qui reste  | Dernier comptage + ajustements des retraits non annulés dont `occurredAt` suit `quantity_changed_at`, dans l'unité du lot. Un lot à zéro est absent du stock et de la liste de courses. |
| Refus         | Recette, ingrédient ou unité inconnus : 422, ensemble. Une recette supprimée est acceptée : un retrait fait hors ligne s'applique encore. Un ingrédient en double : 422. |

### Mise en œuvre

- `stock_consumption` (entité) : utilisateur, recette, `occurred_at` plafonné à l'heure du serveur,
  `cancelled_at`.
- `stock_adjustment` (composante du retrait, clé `(stock_consumption_id, stock_item_id)`) : la variation du lot,
  négative pour un retrait, et son unité, en `numeric(10, 3)` : un gramme pris sur un lot compté en kilogrammes.
- `stockLeft` (`src/stock/stock-left.ts`) calcule ce qui reste par une sous-requête ; le stock, la liste de courses
  et le retrait la partagent. La conversion d'unités est commune à la liste et au retrait
  (`src/units/unit-conversion.ts`).
- Le retrait verrouille les lots de ses ingrédients (`for update`) : deux retraits simultanés ne prennent pas la
  même quantité.
- Module `stock-consumption`.

### Conséquences

- API écrite le 2026-12-22 et vérifiée par ses tests e2e ; application branchée le même jour : « Terminer » lit
  l'aperçu, « Valider » termine la cuisine sans attendre le retrait, et « Annuler » reste offert 5 s dans le Toast.
- Un comptage daté avant un retrait, même synchronisé après, garde le retrait ; un comptage daté après l'efface.
- Un ajustement dont l'unité n'est plus celle du lot (comptage antérieur au retrait, synchronisé après, dans une
  autre unité) est ignoré.
- La forme `POST /me/stock-items/{id}/adjustments` envisagée par la section « Forme des écritures » est
  remplacée par un retrait groupé : la feuille retire plusieurs ingrédients, sur plusieurs lots, en une
  opération annulable.

### À différer

| Sujet                          | Déclencheur                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| Ajustement à la main d'un lot (réapprovisionner, jeter) | Un geste dessiné ; un comptage le remplace aujourd'hui. |
| Écritures hors ligne du retrait | La file d'écritures hors ligne de l'application.                  |

### Alternatives écartées

- **Ajustements par lot, envoyés par l'application** : elle devrait connaître les lots, leurs unités et les
  facteurs de conversion, et un retrait sur trois lots demanderait trois écritures à annuler ensemble.
- **Annulation par des ajustements inverses** : le retrait resterait visible dans l'historique comme deux
  opérations, et un rejeu de l'annulation demanderait sa propre clé.
- **Lot supprimé quand il est vide** : « Annuler » devrait le recréer, sous un nouvel identifiant.

## Mode cuisine

Décidé le 2026-12-22.

### Contexte

La progression du mode cuisine vivait dans l'écran : la quitter, ou quitter l'application, la perdait. La maquette
la conserve par recette : « Reprendre · N / M » et « Recommencer » en consultation, et le Dialog « Quitter le mode
cuisine ? » promet que les cases cochées « le resteront ». La table `cooking_session` existait sans route ; la
règle « Recette modifiée pendant le mode cuisine » (section « Résolution des conflits ») fixait déjà le
changement de version.

### Décision

| Sujet           | Comportement                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Session         | `POST /me/cooking-sessions` : identifiant client, recette, portions ; la session suit la version courante de la recette. Rejeu à 200, 409 sur un id d'un autre utilisateur, recette absente ou supprimée : 422. |
| Reprise         | `GET /me/recipes/{recipeId}/cooking-session` : la dernière session en cours de l'utilisateur pour la recette (`id` le plus grand), ou 404. |
| Cases cochées   | `PUT /me/cooking-sessions/{id}/progress` : les ingrédients (par `ingredient.id`) et les étapes (par position) cochés, la version de la recette et un `changedAt`. Toutes les cases ensemble, la plus récente l'emporte. |
| Version         | Des cases envoyées pour une autre version que la version courante sont ignorées. Celles d'une version antérieure sont vidées à la lecture et remplacées à la prochaine écriture, quel que soit son `changedAt`. |
| Terminer        | `PUT /me/cooking-sessions/{id}/finished` : `finished_at`, plafonné à l'heure du serveur. Sans case cochée, l'application ouvre d'abord une session : la recette compte comme cuisinée. |
| Recommencer     | `DELETE /me/cooking-sessions/{id}` : `abandoned_at`. Rejeu à 204. |
| Session close   | Terminée ou abandonnée, une session n'accepte plus d'écriture : un envoi rejoué ne la rouvre pas, et la prochaine case cochée ouvre une nouvelle session. |
| Refus           | Ingrédient absent de la recette, étape inexistante ou case en double : 422. Session d'un autre utilisateur : 404. |

### Mise en œuvre

- `cooking_session` reçoit `progress_changed_at`, l'horodatage des cases, vide tant qu'aucune n'a été envoyée : les
  premières cases s'appliquent même envoyées dans la milliseconde de l'identifiant de la session.
- Une session est désignée par son identifiant, pas par sa recette : un « Recommencer » rejoué ne ferme pas une
  session ouverte depuis sur un autre appareil.
- Module `cooking-sessions`.

### Alternatives écartées

- **Une progression par recette** (`PUT /me/cooking-progress/{recipeId}`) : sans identifiant, un abandon ou une fin
  rejoués hors ligne fermeraient la session suivante.
- **Une affectation par case** : un horodatage par case pour une liste que le même utilisateur coche, le plus
  souvent sur un seul appareil.

### À différer

| Sujet                                   | Déclencheur                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| Reprise hors ligne                      | Le cache persisté de TanStack Query (section « Données du compte »). |
| Lien avec le repas planifié (`meal_plan_entry_id`) | L'ouverture du mode cuisine depuis un repas du planning. |

### Conséquences

- API écrite le 2026-12-22 et vérifiée par ses tests e2e ; l'application est branchée le même jour : elle lit la session à l'ouverture du détail et envoie ses écritures l'une après l'autre, affichées tout de suite.
- Les sessions terminées gardent un historique des recettes cuisinées.

## Création d'ingrédient

Décidé le 2026-12-22.

### Contexte

Le formulaire de recette, « Ajouter au stock » et « Ajouter un article » des Courses proposent « Créer « … » » sous
leurs suggestions. La feuille « Nouvel ingrédient » de la maquette demande un nom, des types de mesure cumulables
(au poids, au volume, à la pièce) et une unité par défaut. `ingredient` avait déjà `created_by_user_id` ; ses
valeurs nutritionnelles et son régime étaient obligatoires, et rien ne disait dans quelles unités un ingrédient se
mesure.

### Décision

| Sujet           | Comportement                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Route           | `POST /ingredients` : identifiant client, nom, rayon par défaut, types de mesure (`MASS`, `VOLUME`, `COUNT`, chacun une fois) et unité par défaut. 201, 200 au rejeu, 409 `id-conflict` sur un id d'un autre utilisateur. |
| Visibilité      | Tout ingrédient est visible de tous : une recette, lisible par toute session, peut le citer. `created_by_user_id` garde l'auteur. |
| Nom déjà pris   | Un ingrédient du même nom, sans casse ni accents, est renvoyé en 200 au lieu d'en créer un autre : l'application l'utilise. |
| Unités          | `ingredient_unit` liste les unités d'un ingrédient. À la création, toutes les unités non retirées de ses types de mesure, pincée comprise pour `COUNT`. `GET /ingredients` les renvoie dans `unitCodes`. |
| Unité par défaut | Une unité des types de mesure, sinon 422 sur `/defaultUnitCode`. Rayon inconnu ou retiré : 422 sur `/defaultAisleCode`. |
| Valeurs inconnues | Valeurs nutritionnelles et `diet_rank` nullables : inconnues pour un ingrédient créé. Les allergènes sont absents. |
| Recettes        | Une ligne dont l'unité n'est pas une unité de l'ingrédient : 422 sur `/ingredients/{i}/unitCode`. |

### Mise en œuvre

- Le nom est comparé par `lower(unaccent(name))` dans la transaction ; l'index unique sur `name` arbitre deux
  créations simultanées du même nom exact, et la seconde renvoie l'ingrédient de la première.
- Le seed donne à chaque ingrédient les unités de la dimension de son unité par défaut, une unité de comptage
  seule (une pincée n'est pas une pièce), ou une liste écrite à la main (cuillères de la farine, pièces de l'oignon).
- `.drizzle` est régénéré : la base de développement ne contient pas de vraies données.

### Alternatives écartées

- **Ingrédient privé à son auteur** : une recette qui le cite deviendrait illisible pour les autres, et le nom
  devrait n'être unique que par utilisateur.
- **409 sur un nom déjà pris** : l'application devrait relire l'ingrédient par son nom ; il lui suffit de le recevoir.
- **Types de mesure stockés sur l'ingrédient** : la farine se mesure à la cuillère sans se mesurer au litre ; les
  unités, une par une, le disent.
- **Valeurs nutritionnelles à zéro** : un ingrédient créé passerait pour vegan et sans calories.

### À différer

| Sujet                                   | Déclencheur                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| Modifier, fusionner ou modérer un ingrédient | Des doublons ou des noms faux dans le catalogue partagé.      |
| Valeurs nutritionnelles, régime et allergènes d'un ingrédient créé | Un écran qui les affiche, ou les filtres de Search.   |
| Unités contrôlées sur le stock et la liste de courses | Une unité refusée par une recette mais acceptée ailleurs.  |
| Index de la comparaison des noms        | Un catalogue assez grand pour que le parcours se voie (section « Référentiels »). |
| Création hors ligne (file d'attente)    | Les écritures hors ligne de l'application.                          |

### Conséquences

- API écrite le 2026-12-22 et vérifiée par ses tests e2e ; application branchée le même jour : le formulaire de
  recette, « Ajouter au stock » et « Ajouter un article » ouvrent la feuille « Nouvel ingrédient », et l'ingrédient
  créé, ou celui du même nom, entre dans la recette, le stock ou la liste.
- Le formulaire de recette ne propose que les unités de l'ingrédient, en création comme en modification.
- Hors ligne, « Créer « … » » reste proposé : l'échec s'affiche dans la feuille, qui reste ouverte.

## Avis

Décidé le 2026-12-22.

### Contexte

Les listes de recettes affichent la moyenne de `recipe_rating`, mais aucune route n'écrit une note, et le détail
n'en affiche aucune. Les maquettes donnent au détail une section « Avis » (moyenne, note et remarque de
l'utilisateur, avis des membres du foyer) et à « Recette terminée » une étape « Comment c'était ? ». Le foyer
n'existe pas encore (section « Autorisation », « Groupes d'utilisateurs »).

### Décision

| Sujet           | Comportement                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Lecture         | `GET /me/recipes/{recipeId}/rating` : `ratingAverage` et `ratingCount` de tous les utilisateurs, `value` et `remark` de l'appelant, null sans avis. |
| Écriture        | `PUT /me/recipes/{recipeId}/rating` : `{ value, remark, changedAt }`. Affectation (section « Forme des écritures ») : une écriture plus ancienne que celle stockée est ignorée ; 200 avec l'avis tel qu'il est. |
| Suppression     | `value: null` retire la note et la remarque. La ligne garde `changed_at` : une écriture plus ancienne rejouée ensuite ne la fait pas revivre, une plus récente note de nouveau. |
| Remarque        | Facultative, 1 000 caractères au plus après `trim`, jamais vide. Une remarque sans note : 422 sur `/remark`. Visible de son auteur seul. |
| Refus           | Recette absente ou supprimée : 404. Note hors de 1 à 5 : 422 sur `/value`.                        |
| Moyenne         | Les avis supprimés n'entrent ni dans la moyenne ni dans le compte, dans les listes comme ici.     |

### Mise en œuvre

- `recipe_rating.value` devient nullable ; `remark` et `changed_at` s'ajoutent. Une contrainte refuse une remarque
  sans note.
- L'écriture est un `insert … on conflict do update … where changed_at < excluded.changed_at`, comme les basiques.
- `.drizzle` est régénéré : la base de développement ne contient pas de vraies données.

### Alternatives écartées

- **`DELETE` de la ligne** : un `PUT` plus ancien rejoué après la suppression ferait revivre la note.
- **Moyenne dans `Recipe`** : elle change sans que la `version` change, et l'ETag servirait une moyenne périmée.
- **Remarque visible de tous** : la maquette la destine au foyer ; sans foyer, son auteur seul la lit.

### À différer

| Sujet                                   | Déclencheur                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| Avis des membres du foyer                | Les groupes d'utilisateurs (section « Autorisation »).             |
| Écritures hors ligne des avis            | La file d'écritures hors ligne de l'application.                   |

### Conséquences

- API écrite le 2026-12-22 et vérifiée par ses tests e2e ; application branchée le même jour : section « Avis » du
  détail, feuille « Votre avis », et « Comment c'était ? » dans « Recette terminée ».
- L'application affiche une écriture dès son envoi et la défait si l'API la refuse ; hors ligne, l'échec s'affiche,
  sans file d'attente.

## Recherche par ingrédients

Décidé le 2026-12-22.

### Contexte

« Cuisiner avec ce que j'ai » (Accueil, Stock, accueil de Search) promet les recettes faisables avec les
ingrédients choisis. `GET /recipes` ne cherchait que par texte.

### Décision

`GET /recipes` prend `ingredientIds`, en plus de `q` (section « Recherche de recettes »).

| Sujet          | Règle                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `ingredientIds` | 1 à 20 identifiants, le paramètre répété ; triés et dédoublonnés. Un identifiant inconnu ne trouve rien. |
| Filtre         | La recette contient au moins un des ingrédients. Avec `q`, les deux filtres s'appliquent.       |
| Requête vide   | Ni `q` ni `ingredientIds` : toutes les recettes (section « Filtres de recherche »).             |
| Manquants      | Ingrédients de la recette hors de la liste et hors des basiques de l'appelant (`user_ingredient_preference.is_staple`). |
| `RELEVANCE`    | Nombre d'ingrédients choisis présents, décroissant ; puis manquants, croissant ; puis la ressemblance du titre à `q` s'il est donné ; puis `(title, id)`. |
| `DURATION`, `RATING` | Inchangés : le filtre s'applique, pas le classement par ingrédients.                      |
| Curseur        | Porte aussi la liste triée : présenté avec une autre liste, il est refusé en 422.               |
| Réponse        | `missingIngredientCount` sur chaque recette, `null` sans `ingredientIds`.                       |

Les basiques comptent comme disponibles : sans cela, presque toute recette manquerait de sel ou d'huile.

### Mise en œuvre

- Deux sous-requêtes corrélées sur `recipe_ingredient`, dont la clé primaire `(recipe_id, ingredient_id)` sert
  d'index : le nombre d'ingrédients choisis et le nombre de manquants. Elles entrent dans le tri et la position
  du curseur, `(matched, missing, score, title, id)`.
- `RecipeSearchRepository` reçoit l'appelant pour lire ses basiques.

### Comportement vérifié

Appels sur l'application, base de développement, basiques de l'utilisateur de développement : sel, poivre,
huile d'olive.

| Cas                                         | Résultat                                                     |
| ------------------------------------------- | ------------------------------------------------------------ |
| Oignon                                      | 3 recettes, de 3 à 5 manquants                               |
| Œuf, oignon, beurre                         | « Pain perdu » et « Tarte aux poireaux » (2 présents, 3 et 4 manquants), puis 3 recettes à 1 présent ; comptes vérifiés en SQL |
| `q=tarte` ; `q=tarte` et oignon              | `missingIngredientCount` nul ; aucun résultat                |
| Page de 1, puis le curseur avec la liste dans l'autre ordre | La page suivante                             |
| Curseur avec une autre liste                | 422                                                          |
| `ingredientIds=oignon`                      | 422 sur `ingredientIds`                                      |
| Identifiant inconnu                         | `total` 0                                                    |

### Alternatives écartées

- **Route dédiée** : doublerait la pagination, le tri et le comptage de `GET /recipes`.
- **Toutes les recettes, triées par manquants** : sans filtre, une recette sans aucun des ingrédients
  choisis peut passer devant.
- **Basiques comptés comme manquants** : le sel ou l'huile pèseraient sur presque toutes les recettes.

### À différer

| Sujet                                   | Déclencheur                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| Quantités en stock                       | Des recettes proposées alors que la quantité ne suffit pas : comparer au stock restant, converti. |
| Index de `recipe_ingredient.ingredient_id` | Un catalogue assez grand pour que le filtre se voie.              |

## Recipe detail : stock et planning

Décidé le 2026-12-23.

### Contexte

Recipe detail montre ce que le stock couvre de chaque ingrédient, ajoute les manquants aux courses et rappelle le
prochain repas prévu de la recette. L'aperçu du stock ne renvoyait que les ingrédients en stock, la liste de
courses ne connaissait que les repas et les ajouts à la main, et le planning ne se filtrait pas par recette.

### Décision

| Sujet              | Règle                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Aperçu du stock    | `GET /me/recipe-stock/{recipeId}?servings=N` renvoie toutes les lignes de la recette, avec `missing`, `isStaple` et `inShoppingList`. |
| Manque             | Le besoin moins le stock connu, arrondi au centième supérieur. Rien pour un basique, ni pour un ingrédient dont un lot n'a pas de quantité ; un lot qui ne se convertit pas ne couvre rien (règles de la liste de courses). |
| Dans la liste      | Un ajout à la main ou un besoin de recette, à acheter ou dans le panier. Les besoins des repas n'en font pas partie : ils dépendent de la période que Courses affiche. |
| Besoin de recette  | `PUT /me/shopping-list/recipe-needs` : recette, `changedAt` et, par ingrédient, la quantité et l'unité. Un besoin par (article, recette) : un envoi plus récent remplace sa quantité et le remet à acheter. Deux recettes s'additionnent. |
| Dans la liste de courses | Sur la ligne de l'unité de l'ingrédient si la quantité s'y convertit, sinon sur une ligne à part. Jamais déduit du stock : la quantité est déjà ce qui manque. `recipeNeeds` les liste par titre de recette. |
| Cocher, retirer, ranger | Les corps de `checked`, `removed` et du rangement portent `recipeNeeds`, les recettes des besoins affichés. Ranger retire les besoins de recette rangés, comme l'ajout à la main. |
| Refus              | Recette inconnue ou supprimée et ingrédient inconnu : 422, ensemble ; puis unité inconnue : 422. Ingrédient en double, quantité non positive : 422. |
| Planning           | `GET /me/meal-plan-entries` prend `recipeId`, facultatif ; le curseur le porte et refuse une autre recette. |

### Mise en œuvre

- `shopping_recipe_need`, composante de `shopping_item` de clé `(shopping_item_id, recipe_id)` : statut, quantité,
  unité, `changed_at`. `.drizzle` est régénéré : la base de développement ne contient pas de vraies données.
- `computeShoppingList` reçoit les besoins de recette ; `toRecipeStock` reçoit les basiques et les ingrédients de
  la liste.

### Alternatives écartées

- **Ajout à la main** : perd « Pour : {recette} », écrase un ajout déjà là et ne s'additionne pas entre deux
  recettes.
- **Besoins des repas dans « Dans la liste »** : la légende changerait avec la période de Courses.
- **Ressource d'aperçu à part** : lirait une seconde fois les lots et les conversions de la fin de cuisine.

### À différer

| Sujet                                   | Déclencheur                                                        |
| --------------------------------------- | ------------------------------------------------------------------ |
| Retirer un besoin de recette depuis Recipe detail | Un geste dessiné ; Courses le retire aujourd'hui.        |
| Écritures hors ligne des besoins de recette | La file d'écritures hors ligne de l'application.               |

### Conséquences

- API écrite le 2026-12-23 et vérifiée par ses tests e2e ; l'application est branchée le même jour : portions
  réglables, légendes de stock, « Ajouter N manquants aux courses », « Prévue … » et « Replanifier » sur le prochain
  repas des 31 jours à venir, besoins de recette dans Courses.
- Une session de cuisine s'ouvre avec les portions choisies dans le détail et les garde : tant que des étapes sont
  cochées, le détail les affiche et ne les laisse pas changer.

## Rappels de péremption

Décidé le 2026-12-23.

### Contexte

Le Compte règle un rappel quotidien (heure, délai) et le Stock propose « Recevoir un rappel ? » au premier lot daté,
mais rien n'était envoyé, et les réglages se perdaient au redémarrage de l'application.

### Décision

| Sujet           | Règle                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Envoi           | Notifications locales, programmées par l'application : aucune API, aucun serveur de notifications. |
| Contenu         | Chaque jour à l'heure réglée, un résumé des lots non basiques dont la date tombe dans le délai, comme « À consommer bientôt » : un lot revient chaque jour jusqu'à sa date. Rien les jours sans lot. |
| Texte           | Titre « À consommer bientôt » ; jusqu'à trois noms, puis « X, y et N autres ». Les noms sont ceux du catalogue, au singulier. |
| Horizon         | 30 jours, reprogrammés à chaque changement du stock, des réglages ou de l'autorisation, et au retour au premier plan. |
| Autorisation    | Demandée par « Activer les rappels » du Stock ou par l'interrupteur du Compte, seulement si iOS ne l'a jamais demandée. Refusée : légende « Rappels désactivés » sous la date, Banner et lien vers les réglages dans le Compte. |
| Question du Stock | Posée une fois : la réponse, « Activer » ou « Plus tard », est gardée sur l'appareil. |
| Toucher         | Ouvre Search sur les ingrédients du rappel (20 au plus), sans clavier ; l'action « Ouvrir le stock » ouvre le Stock. Vaut aussi quand le toucher lance l'application. |
| Réglages        | Tous les réglages du Compte sont gardés sur l'appareil (MMKV), et ceux de la section « Préférences de recherche du compte » aussi dans le compte ; un champ absent ou devenu invalide reprend sa valeur par défaut. |

### Mise en œuvre

- `expo-notifications`, sans notifications distantes (`enableRemoteNotifications: false`) ; canal Android
  « Rappels ».
- Le calcul (`expiryReminders`) est pur et testé ; la programmation remplace toutes les notifications de
  l'application et ne repart pas si le plan n'a pas changé.

### Alternatives écartées

- **Notifications envoyées par le serveur** : demanderaient des jetons d'appareil et une tâche planifiée, pour
  un contenu que l'application connaît déjà.
- **Un rappel par lot, à sa date moins le délai** : plusieurs notifications le même jour pour un plein de courses.
- **Réglages dans l'API** : ils ne servent qu'à l'appareil qui programme les rappels.

### À différer

| Sujet                               | Déclencheur                                                        |
| ----------------------------------- | ------------------------------------------------------------------ |
| Rappels au-delà de 30 jours sans ouvrir l'application | Une tâche de fond de l'application.                  |
| Réglages partagés entre appareils   | Le compte utilisateur synchronisé.                                 |

### Conséquences

- Vérifié dans le simulateur iOS ; Android n'est pas vérifié.

## Préférences alimentaires dans la recherche

Décidé le 2026-12-23.

### Contexte

Le Compte enregistre un régime, des restrictions et des ingrédients à éviter, que Search et la feuille « Choix de
recette » du Planning doivent appliquer. `GET /recipes` ne savait filtrer ni par régime ni par allergène, et la table
`allergen` était vide.

### Décision

`GET /recipes` prend trois paramètres facultatifs. Ils ne font qu'écarter des recettes.

| Sujet                   | Règle                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| `diet`                  | `VEGAN`, `VEGETARIAN` ou `PESCATARIAN` : garde les recettes dont chaque ingrédient a un `diet_rank` au plus de 0, 1 ou 2. Omnivore : pas de paramètre. |
| Régime inconnu          | Un ingrédient sans `diet_rank` (un ingrédient créé) ne convient à aucun régime : sa recette est écartée dès qu'un régime est demandé. |
| `excludedAllergens`     | `GLUTEN`, `LACTOSE`, le paramètre répété ; triés et dédoublonnés. Écarte les recettes dont un ingrédient est lié à l'un d'eux (`ingredient_allergen`). |
| Allergène inconnu       | Un ingrédient sans lien n'écarte rien : l'absence de lien ne prouve pas l'absence d'allergène. Un ingrédient importé dont l'allergène est inconnu a un lien incertain, qui l'écarte (section « Import des ingrédients »). |
| `excludedIngredientIds` | 1 à 20 identifiants, le paramètre répété ; triés et dédoublonnés. Écarte les recettes qui en contiennent un. |
| Curseur                 | Porte aussi les trois paramètres : présenté avec d'autres, il est refusé en 422.               |
| Préférences             | Envoyées par l'application à chaque recherche, depuis les réglages gardés sur l'appareil.       |

`allergen` reçoit une colonne `code`, unique, nom stable dans l'API. Le seed crée `GLUTEN` et `LACTOSE` et les lie
aux ingrédients du catalogue qui en contiennent.

### Mise en œuvre

- Trois `not exists` corrélés sur `recipe_ingredient`, joint à `ingredient` pour le régime et à
  `ingredient_allergen` et `allergen` pour les allergènes.
- Le service traduit `diet` en rang maximal ; le dépôt ne connaît que ce rang.
- Application : les préférences pré-remplissent les filtres de recherche (section « Filtres de recherche »), sans
  l'omnivore ni les ingrédients choisis pour « Cuisiner avec ce que j'ai ».
- Recipe detail confronte les ingrédients de la recette aux ingrédients à éviter, sans appel à l'API.
- L'écran Préférences limite les ingrédients à éviter à 20, la borne de `excludedIngredientIds`.

### Comportement vérifié

Appels sur l'application, base de développement, recherche `q=e` (5 recettes) ; régimes et allergènes de chaque
recette recalculés en SQL.

| Cas                                         | Résultat                                                     |
| ------------------------------------------- | ------------------------------------------------------------ |
| `diet=PESCATARIAN` ; `VEGETARIAN`           | 4 recettes : le bœuf bourguignon est écarté                  |
| `diet=VEGAN`                                | « Curry de lentilles corail » seul                           |
| `excludedAllergens=GLUTEN`                  | 3 recettes : « Pain perdu » et « Tarte aux poireaux » écartées |
| `GLUTEN` et `LACTOSE`                       | 2 recettes : le velouté de potimarron s'y ajoute             |
| Beurre exclu                                | 3 recettes                                                   |
| Page de 2 avec `diet`, puis le curseur      | La page suivante ; 422 avec un autre régime ou sans régime   |
| `diet=OMNIVORE`                             | 422 sur `diet`                                               |

### Alternatives écartées

- **Préférences lues dans l'API (`user_allergen`, `user_settings`)** : les réglages restent sur l'appareil
  (« Rappels de péremption »), et une préférence retirée le temps d'une recherche demanderait un paramètre de
  toute façon.
- **Régime inconnu accepté** : « Végétarien » ne serait plus une garantie.
- **Allergènes en texte libre** : un code stable laisse l'application traduire le libellé.

### À différer

| Sujet                                       | Déclencheur                                                  |
| ------------------------------------------- | ------------------------------------------------------------ |
| Autres allergènes (arachide, fruits à coque…) | Une restriction de plus dans le Compte.                      |
| Régime et allergènes d'un ingrédient créé    | Un formulaire qui les demande, ou une revue du catalogue.    |
| Préférences partagées entre appareils        | Le compte utilisateur synchronisé.                           |
| Allergènes signalés sur Recipe detail        | Les allergènes de chaque ingrédient dans `GET /ingredients`. |

## Filtres de recherche

Décidé le 2026-12-23.

### Contexte

Le panneau Filtres de Search et de la feuille « Choix de recette » du Planning filtre par type de plat, temps total,
difficulté, note et ingrédients présents, et Search montre des résultats sans texte. `GET /recipes` exigeait `q` ou
`ingredientIds` et ne connaissait aucun de ces filtres.

### Décision

`GET /recipes` prend cinq paramètres facultatifs. Aucun critère n'est plus obligatoire : sans aucun, la recherche
renvoie toutes les recettes non supprimées, triées par titre en `RELEVANCE`.

| Paramètre               | Règle                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `dishTypeCodes`         | 1 à 20 codes du référentiel `dish_type`, le paramètre répété ; triés et dédoublonnés. Garde les recettes de l'un d'eux ; un code inconnu ne trouve rien. |
| `maxTotalDuration`      | Durée ISO 8601 (`PT45M`), sans années ni mois. Garde les recettes dont `prep_duration + cook_duration` est au plus cette durée. |
| `maxDifficulty`         | Entier de 1 à 5 : garde les recettes de cette difficulté ou moins.                     |
| `minRating`             | Entier de 1 à 5 : garde les recettes dont la note moyenne est au moins cette valeur ; une recette sans note est écartée. |
| `requiredIngredientIds` | 1 à 20 identifiants, le paramètre répété ; triés et dédoublonnés. Garde les recettes qui les contiennent tous (« Avec ces ingrédients »), quand `ingredientIds` en demande un seul (« Cuisiner avec ce que j'ai »). |
| Curseur                 | Porte tous les critères : présenté avec d'autres, il est refusé en 422.                 |

### Mise en œuvre

- Le dépôt ajoute une condition par filtre : `= any` sur `dish_type_code`, des comparaisons sur la durée totale
  (l'expression indexée `total_duration`), `difficulty` et la note moyenne, et un `exists` sur `recipe_ingredient`
  par ingrédient requis.
- Le curseur porte les critères en une seule clé, leur JSON aux clés triées et sans les absents, au lieu d'un champ
  par critère.

### Côté application

- **Un seul état de filtres** (`useRecipeFilters`) pour Search et la feuille « Choix de recette » du Planning,
  pré-rempli par les préférences alimentaires. Il vit le temps de Search, ou jusqu'à la réouverture de la feuille.
- **Puces** : une par filtre actif, retirable ; leur nombre est le compteur de « Filtres ». Les ingrédients de
  « Cuisiner avec ce que j'ai » ont leurs propres puces, hors du compteur.
- **Raccourcis** « Végétarien », « ≤ 30 min » et ceux de saison (section « Saisons »), sur l'accueil comme dans les
  résultats, tant qu'aucun filtre n'est actif.
- **Recherche sans texte** dès qu'un filtre autre qu'une préférence est actif, ou une fois le panneau appliqué ; les
  préférences seules laissent l'accueil, et « Réinitialiser les filtres » y ramène.
- **Brouillon** : le panneau garde ses changements jusqu'à « Afficher N recettes » ; N vient de la même recherche
  avec `limit=1`, 250 ms après le dernier changement. À 0, le bouton est désactivé (« Aucune recette »).
- **Sans résultat avec des filtres** : « Aucune recette avec ces N filtres » et, quand ils diffèrent des
  préférences, « Réinitialiser les filtres ».

### Comportement vérifié

Appels sur l'application, base de développement (5 recettes) ; type, difficulté, durée totale, note et ingrédients
de chaque recette relus en SQL.

| Cas                                         | Résultat                                                     |
| ------------------------------------------- | ------------------------------------------------------------ |
| Sans paramètre                              | Les 5 recettes, par titre                                    |
| `dishTypeCodes=MAIN` ; avec `DESSERT`       | 3 recettes ; 4 avec « Pain perdu »                           |
| `maxTotalDuration=PT45M`                    | 3 recettes, dont le velouté à 45 min                         |
| `maxDifficulty=1`                           | 3 recettes                                                   |
| `minRating=4` ; `minRating=5`               | « Tarte aux poireaux » (4,5) et le curry (4) ; aucune        |
| Beurre et œuf requis ; beurre et lait       | « Pain perdu » et « Tarte aux poireaux » ; « Pain perdu »    |
| `q=e`, `MAIN`, difficulté 2 au plus         | Le curry et la tarte                                         |
| Page de 2 avec `maxDifficulty=2`, puis le curseur | La page suivante ; 422 avec une autre difficulté ou sans filtre |
| `dishTypeCodes=UNKNOWN`                     | `total` 0                                                    |
| `maxDifficulty=6` ; `maxTotalDuration=45`   | 422 sur le paramètre                                         |

### Alternatives écartées

- **`maxTotalDuration` en minutes** : les durées de l'API sont en ISO 8601, comme `prepDuration`.
- **Recettes sans note gardées par `minRating`** : « 4 ★ et + » ne serait plus une garantie.
- **Texte toujours obligatoire** : le panneau Filtres seul ne montrerait rien.
- **Filtres appliqués à chaque changement du panneau** : une recherche par tag touché, et pas de retour en arrière
  en fermant le panneau.
- **Seconde feuille pour les filtres du Planning** : deux feuilles empilées, que Figma écarte ; la feuille du créneau
  devient le panneau, avec un retour.

### À différer

| Sujet                         | Déclencheur                                                              |
| ----------------------------- | ------------------------------------------------------------------------ |
| Style de cuisson              | Des données et une saisie pour `recipe_cooking_method`.                  |
| Nutrition par portion         | Des quantités converties en grammes pour chaque ligne de recette.        |
| Élargir le filtre le plus restrictif | La suggestion « Passer à 45 min » de l'état sans résultat.        |
| Apéritif, Accompagnement, Boisson | Ces types dans le référentiel `dish_type`.                           |

## Saisons

Décidé le 2026-12-28.

### Contexte

La recherche doit garder les recettes de saison. Rien ne dit quand un ingrédient est produit, et la réponse dépend du
climat : la France métropolitaine d'abord, d'autres zones ensuite.

### Décision

La saison d'une recette se calcule à partir de ses ingrédients : rien n'est saisi sur la recette. Une recette convient
à un mois quand tous ses ingrédients saisonniers sont de saison ce mois-là.

- `climate_zone` : référentiel des zones. Une seule ligne, `FR`.
- `ingredient_season` : les mois de saison d'un ingrédient dans une zone, un bit par mois dans `season_months`, de 1
  pour janvier à 2048 pour décembre.
- **Pas de ligne, pas de saison** : un ingrédient sans ligne dans la zone convient toute l'année. C'est le cas des
  produits importés, de ce qui se conserve des mois (carotte, oignon, ail) et des herbes ajoutées en petite quantité.
  Ni zéro mois ni douze ne s'enregistrent.

`GET /recipes` prend trois paramètres facultatifs :

| Paramètre         | Règle                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `seasonMonths`    | 1 à 12 mois, le paramètre répété ; triés et dédoublonnés. Garde les recettes qui conviennent à l'un d'eux. |
| `seasonMatch`     | `IN_SEASON` (par défaut) écarte les recettes sans ingrédient saisonnier ; `NOT_OUT_OF_SEASON` les garde. |
| `climateZoneCode` | Zone des saisons, `FR` par défaut. Dans une zone inconnue, aucun ingrédient n'est saisonnier. |

Sans `seasonMonths`, les deux autres sont sans effet. L'application envoie les mois : le serveur ne connaît ni la date
de l'utilisateur, ni ce que « printemps » recouvre.

### Mise en œuvre

- Une sous-requête prend le `bit_and` des `season_months` des ingrédients de la recette : ses mois communs, `null`
  sans ingrédient saisonnier. La recette est gardée quand `& mois demandés` n'est pas 0 ; `NOT_OUT_OF_SEASON` remplace
  `null` par les douze mois.
- `bitwiseAnd` (opérateur `&`) s'ajoute à `drizzle-pg-dialect`.
- Les mois du seed sont indicatifs, établis pour le projet. Ceux des calendriers publics ne sont pas recopiés sans
  vérifier leur licence.

### Côté application

- **Section « Saison »** du panneau Filtres : « Toutes saisons », « De saison » (`IN_SEASON`) ou « Rien hors saison »
  (`NOT_OUT_OF_SEASON`). Une fois un filtre choisi, la période : « En ce moment » d'abord, ou une saison.
- **Mois envoyés** : le mois en cours de l'appareil, ou mars à mai, juin à août, septembre à novembre, décembre à
  février.
- **Puce** : « De saison », ou « De saison · hiver » pour une saison. Un seul filtre à la fois : « Rien hors saison »
  contient toujours les résultats de « De saison ».
- **Raccourcis** « De saison » et « Rien hors saison », pour le mois en cours, après « Végétarien » et « ≤ 30 min ».
- La feuille « Choix de recette » du Planning partage ces filtres (section « Filtres de recherche »).
- **Préférence** : « Plats de saison » du Compte (« Toutes saisons » par défaut) pré-remplit le filtre, pour le mois en
  cours, et « Zone climatique » donne `climateZoneCode`. Section « Préférences de recherche du compte ».

### Conséquences

- Deux ingrédients de saison à des mois différents, sans mois commun, donnent une recette jamais de saison.
- Ajouter une zone est un ajout de données, sans migration. Une zone incomplète ferait passer ses ingrédients sans
  ligne pour neutres : elle n'est à proposer qu'une fois renseignée.
- Un ingrédient créé par un utilisateur est neutre.
- `GET /climate-zones` liste les zones non retirées : ajouter la ligne d'une zone la propose dans le Compte.

### Comportement vérifié

Appels sur l'API, base de développement (17 recettes).

| Cas                                            | Résultat                                                     |
| ---------------------------------------------- | ------------------------------------------------------------ |
| `seasonMonths=12`                              | 4 recettes, dont la tarte aux poireaux et le velouté de potimarron |
| `seasonMonths=12`, `NOT_OUT_OF_SEASON`         | 12 recettes : les 4 et les 8 sans ingrédient saisonnier      |
| `seasonMonths=7` ; avec `NOT_OUT_OF_SEASON`    | 5 recettes ; 13                                              |
| `seasonMonths=7`, `climateZoneCode=XX`         | Aucune recette                                               |
| Page suivante avec un autre mois               | 422                                                          |
| `seasonMonths=13`                              | 422 sur le paramètre                                         |

### Alternatives écartées

- **Une colonne `season_months` sur `ingredient`** : une seconde zone demanderait une migration.
- **Une ligne par mois** : jusqu'à onze lignes par ingrédient et par zone, pour un ensemble toujours lu en entier.
- **Une étiquette « De saison » saisie sur la recette** : elle se contredirait avec ses ingrédients.
- **Des saisons (`WINTER`) dans l'API** : leurs mois dépendent de la zone et du sens donné au mot.

### À différer

| Sujet                               | Déclencheur                                                       |
| ----------------------------------- | ----------------------------------------------------------------- |
| Mois du repas dans la feuille du Planning, au lieu du mois en cours | Des repas prévus plusieurs semaines à l'avance. |
| Saison dans les « Idées de recettes » de l'Accueil | Des idées à choisir aussi selon la saison.         |

## Préférences de recherche du compte

Décidé le 2026-12-28.

### Contexte

La zone climatique et le goût pour les plats de saison valent pour l'utilisateur, pas pour un appareil. Les réglages du
Compte restaient jusque-là sur l'appareil.

### Décision

`user_settings` garde `climate_zone_code` (`FR` par défaut), `season_match` (`null` : pas de filtre) et l'heure de leur
dernier changement, `search_preferences_changed_at`.

| Sujet                         | Règle                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `GET /me/search-preferences`  | Les préférences, ou les valeurs par défaut avec `changedAt` à `null` tant que rien n'a été choisi. |
| `PUT /me/search-preferences`  | Les remplace. Un changement plus ancien que celui enregistré est ignoré ; la réponse donne l'état actuel. Zone inconnue ou retirée : 422. |
| Recherche                     | L'application envoie toujours les paramètres de `GET /recipes` ; l'API ne lit pas les préférences. |
| Copie sur l'appareil          | Sert hors ligne et sans compte. Un changement est envoyé aussitôt, ou au retour du réseau. |
| Connexion                     | Les préférences du compte l'emportent. S'il n'en a pas, il reçoit celles choisies avant la première connexion. |
| Autre compte sur l'appareil   | Ne reçoit jamais les préférences du compte précédent.                                   |

### Conséquences

- `shopping_horizon` devient facultatif : la ligne de `user_settings` naît sans période choisie.
- Un changement fait sur un appareil arrive sur un autre à son prochain lancement.

### Alternatives écartées

- **Préférences appliquées par l'API à chaque recherche** : en retirer une le temps d'une recherche demanderait un
  paramètre de plus.
- **Tous les réglages dans le compte** : le régime, les restrictions et les ingrédients à éviter le demanderont aussi,
  mais avec leurs propres tables (`user_allergen`, `user_ingredient_preference`).

### À différer

| Sujet                                               | Déclencheur                                         |
| --------------------------------------------------- | --------------------------------------------------- |
| Régime, restrictions et ingrédients à éviter partagés entre appareils | Une demande, ou un second appareil. |

## Recherches récentes

Décidé le 2026-12-23.

### Contexte

L'accueil de Search montre les recherches récentes de l'utilisateur, effaçables une à une. La table
`user_recent_search` (une liste de 10 textes au plus, la plus récente en tête) existait sans route ; FIGMA.md les
supposait stockées sur l'appareil.

### Décision

Les recherches récentes sont des données du compte (section « Données du compte ») : elles suivent l'utilisateur
d'un appareil à l'autre.

| Route                                  | Règle                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `GET /me/recent-searches`              | `{ queries }`, la plus récente en tête ; une liste vide tant que l'utilisateur n'a rien cherché. |
| `POST /me/recent-searches`             | `{ query }`, sans les espaces autour, 1 à 100 caractères comme `q`. Le texte passe en tête, sans son occurrence précédente, et la liste est coupée à 10. Répond la liste telle qu'elle est. |
| `DELETE /me/recent-searches/{query}`   | Retire le texte, encodé dans le chemin ; un texte absent ne change rien. 204.  |

Les textes sont comparés tels quels : « Curry » et « curry » sont deux recherches.

### Mise en œuvre

- L'ajout est une seule instruction : `insert … on conflict (user_id) do update set queries =
  (array_prepend($1, array_remove(queries, $1)))[1:10]`. `drizzle-pg-dialect` reçoit `arrayPrepend`, `arrayRemove` et
  `arraySlice`.
- Le retrait est un `update … set queries = array_remove(queries, $1)`.
- `authenticationProblemSchema` passe dans `problems/problem.ts`, partagé par `GET /me` et `GET /me/recent-searches`.

### Côté application

- **Les 3 plus récentes** sur l'accueil de Search et de la feuille « Choix de recette » du Planning
  (`useRecentSearches`, `useSearchHome`).
- **Enregistrement** d'un texte non vide par la touche Rechercher du clavier, ou en ouvrant une recette (Search) ou
  en la choisissant (Planning) depuis ses résultats : taper seul n'enregistre rien, la recherche partant à chaque
  pause de saisie.
- **Toucher une recherche récente** remplit la barre, lance la recherche et remet le texte en tête.
- **« × »** retire le texte de l'affichage tout de suite, et le remet si l'API refuse.
- **Tuiles « Parcourir par catégorie »** : les types de plat ; une tuile garde ce seul type dans les filtres, ce qui
  lance la recherche sans texte.

### Comportement vérifié

Appels sur l'application, base de développement ; la table relue en SQL.

| Cas                                         | Résultat                                                     |
| ------------------------------------------- | ------------------------------------------------------------ |
| `GET` sans ligne                            | `{ queries: [] }`                                            |
| Trois textes, puis le premier à nouveau     | Le premier revient en tête, une seule fois                   |
| Onze textes de plus                         | Les 10 plus récents ; `cardinality` 10                       |
| `DELETE` d'un texte présent ; absent        | 204 et le texte retiré ; 204 sans changement                 |
| `DELETE` de « bœuf / 4 », encodé            | 204 et le texte retiré                                       |
| Texte vide ; 101 caractères                 | 422 sur `/query`                                             |

### Alternatives écartées

- **Stockage sur l'appareil** : simple et disponible hors ligne, mais propre à chaque appareil ; la table et la
  section « Données du compte » existaient déjà.
- **Affectation avec `changedAt`** (section « Forme des écritures ») : une date par texte, et des marques de
  retrait pour qu'un retrait ne soit pas défait par une recherche plus ancienne rejouée. Pour une liste de
  commodité, l'ordre d'arrivée suffit : un ajout rejoué plus tard remonte seulement son texte en tête.
- **Dédoublonnage sans la casse** : la liste garderait la graphie de la première recherche ; à revoir si les doublons
  se voient.

### À différer

| Sujet                         | Déclencheur                                                              |
| ----------------------------- | ------------------------------------------------------------------------ |
| Ordre par heure de recherche  | Des recherches faites hors ligne sur deux appareils qui s'affichent dans le mauvais ordre. |

## Suggestions de recherche

Décidé le 2026-12-23.

### Contexte

La maquette « Search — Saisie » montre, pendant la frappe, des suggestions groupées : des recettes, des
ingrédients (« Recettes avec … ») et des types de plat, la partie tapée en gras. `GET /recipes` est trop lourde
pour être appelée à chaque frappe (total, filtres, curseur), et `GET /ingredients?q=` propose tout le catalogue,
des ingrédients d'aucune recette compris.

### Décision

`GET /search-suggestions?q=` répond `SearchSuggestions` : `recipes` (`id`, `title`) et `ingredients` (`id`,
`name`), 3 au plus chacun, sans pagination.

| Sujet          | Règle                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------- |
| `q`            | Obligatoire, sans espaces autour, de 1 à 100 caractères ; sinon 422 sur `q`.                |
| Correspondance | Un mot du titre ou du nom commence par `q`, sans casse ni accents : `tom` trouve « Tarte à la tomate », pas « Fantôme ». |
| Ordre          | Les titres ou noms qui commencent par `q`, puis les autres ; chacun par titre ou nom, puis `id`. |
| Recettes       | Non supprimées, sans les filtres de la recherche : une suggestion mène à la recette elle-même. |
| Ingrédients    | Ceux d'au moins une recette non supprimée, pour que « Recettes avec … » trouve quelque chose. |
| Types de plat  | Absents : l'application a déjà la liste (`GET /dish-types`) et la filtre elle-même.         |

### Mise en œuvre

- La correspondance est `unaccent(title) ~* unaccent('\m' || q)`, `q` échappé : `\m` marque le début d'un mot,
  après une espace, une apostrophe ou un tiret. `drizzle-pg-dialect` reçoit `regexMatchIgnoringCase` (`~*`) et
  `wordStartPattern`, qui échappe les caractères spéciaux des expressions rationnelles.
- `SearchSuggestionsService` lance les deux requêtes ensemble, hors transaction, comme la recherche.
- Aucun index ne sert l'expression : comme pour la recherche (section « Recherche de recettes », « Index de la
  recherche »), le parcours de table suffit à la taille du catalogue.

### Côté application

- **Saisie et recherche séparées** : la barre garde le texte tapé, la recherche le texte validé, par la touche
  Rechercher, une recherche récente ou une suggestion. Tant qu'ils diffèrent, les suggestions (`useSearchSuggestions`,
  250 ms après la dernière frappe) remplacent l'accueil ou les résultats ; `GET /recipes` n'est plus appelée pendant
  la frappe. Vider la barre revient à l'accueil.
- **Recette suggérée** : agit comme un résultat, ouverte dans Search, planifiée dans la feuille du Planning, sans
  enregistrer de recherche récente.
- **« Recettes avec {ingrédient} »** : ajoute l'ingrédient au filtre « Avec ces ingrédients » (et le retire de ceux à
  éviter), vide la barre et cherche sans texte.
- **Catégories** : les types de plat dont un mot commence par le texte, 3 au plus, filtrés dans l'application ; en
  choisir une garde ce type dans les filtres, comme une tuile de l'accueil.
- **Partie en gras** : calculée dans l'application avec la même règle que l'API (début de mot, sans casse ni accents,
  « œ » pour « oe »).

### Comportement vérifié

Appels sur l'application, base de développement ; résultats comparés au SQL.

| Cas                                     | Résultat                                                              |
| --------------------------------------- | --------------------------------------------------------------------- |
| `po`                                    | « Tarte aux poireaux », « Velouté de potimarron » ; Poireau, Potimarron, « Curry en poudre » |
| `veloute` ; `bœuf`                      | « Velouté de potimarron » ; « Bœuf bourguignon » et « Bœuf à braiser » |
| `tom`                                   | L'ingrédient Tomate seul : aucune recette n'a de mot en `tom`         |
| `a.b` ; `l'`                            | Rien : les caractères spéciaux sont pris tels quels                   |
| `q` absent ; d'espaces                  | 422 sur `q`                                                           |
| Réponse                                 | `Cache-Control: no-store`                                             |

### Alternatives écartées

- **`GET /recipes` et `GET /ingredients` appelées par l'application** : deux appels par frappe, le total et les
  filtres calculés pour rien, et des ingrédients qui ne mènent à aucune recette.
- **Sous-chaîne (`ilike '%q%'`)** : `tom` suggère « Fantôme ».
- **`ilike 'q%' or ilike '% q%'`** : manque les mots après une apostrophe ou un tiret (« l'oignon »,
  « pommes-de-terre »).
- **Ressemblance (`<%`)** : tolère les fautes, mais une suggestion porte sur un début de mot encore incomplet,
  que la ressemblance note mal.

### À différer

| Sujet                        | Déclencheur                                                                 |
| ---------------------------- | --------------------------------------------------------------------------- |
| Suggestions selon les filtres | Des suggestions qui mènent à « Aucune recette » une fois les préférences appliquées. |
| Index des suggestions        | Le même que celui de la recherche (« Index de la recherche »).             |

## Hors ligne côté application

Décidé le 2026-12-23.

### Contexte

Sans réseau, TanStack Query met les requêtes en pause : un écran jamais lu restait en chargement, et rien ne
survivait à la fermeture de l'application. Les maquettes demandent le contenu déjà lu avec sa date, Planning, Stock
et Mes recettes en lecture seule, et une liste de courses modifiable.

### Décision

| Sujet                | Règle                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| Réseau               | `expo-network` renseigne `onlineManager`. Un état inconnu compte comme connecté.               |
| Cache                | Toutes les lectures sont gardées dans MMKV, 7 jours après leur dernière réponse, sauf ce qui suit la frappe (recherche, suggestions, ingrédients cherchés). |
| Version              | Une autre version de l'application repart sans cache.                                          |
| Hors ligne, déjà lu  | Le contenu et la date de sa lecture, même si sa dernière relecture avait échoué.               |
| Hors ligne, jamais lu | L'état d'erreur de l'écran.                                                                   |
| Mes recettes         | Afficher la liste lit aussi chaque recette absente du cache, avec les noms de ses ingrédients. |
| Liste de courses     | Sa période commence chaque jour : hors ligne, une période jamais lue montre la dernière liste lue, avec sa date. |
| Écritures            | Envoyées même hors ligne : elles échouent aussitôt, avec les messages d'échec existants.       |
| Écritures de Courses | Une file enregistrée dans MMKV, à part du cache : sans limite de durée, gardée d'une version à l'autre. Les changements partent un par un, dans l'ordre et datés du geste. « Ranger » passe par la file, mais n'est pas proposé hors ligne. |
| API injoignable      | Sans réponse, ou avec 408, 429 ou 5xx, un changement de Courses est renvoyé jusqu'à ce qu'il passe. Après deux échecs, Courses montre le bandeau hors ligne. |
| Changement refusé    | Toute autre réponse 4xx le retire de la file : il disparaît de la liste et un Toast nomme l'article. Les suivants partent. |
| Suggestions de Courses | Hors ligne, parmi les ingrédients déjà lus (recettes et recherches). Créer un ingrédient demande le réseau. |

### Mise en œuvre

- `services/network` : `watchNetwork` et `useIsOnline`. En développement, les liens `food://dev/offline` et
  `food://dev/online` coupent et rétablissent le réseau de l'application, ce que le simulateur ne permet pas :
  `xcrun simctl openurl booted food://dev/offline`.
- `services/api/query-client.ts` : options du client et du cache enregistré ; `typedQuery` marque les lectures qui
  n'y vont pas.
- `useReadState` donne à une route son erreur, son chargement et la date de ses données.
- `services/api/shopping-queue.ts` : la file est celle des mutations de TanStack Query (même `scope`), écrite dans MMKV
  à chaque événement et relancée au démarrage. `useShoppingQueue` en donne l'état.
- `useShoppingList` applique les changements en attente à la dernière liste lue (`applyShoppingChanges`), sans la
  modifier : un refus n'a rien à défaire. Un changement envoyé est écrit dans la liste en cache, qui garde la date de
  sa lecture, et les listes sont relues après le dernier.
- La quantité totale d'un article ajouté à la main que des repas demandent aussi vient de l'API, à la relecture.

### Alternatives écartées

- **Laisser les écritures en pause** (comportement par défaut) : un formulaire envoyé hors ligne resterait en cours
  sans rien dire.
- **Garder seulement les lectures réussies** (comportement par défaut) : une relecture ratée effacerait du cache
  enregistré les données encore affichées.
- **`NetInfo`** : même service, hors du SDK Expo.
- **Garder la file dans le cache enregistré** : elle serait perdue après 7 jours ou à la mise à jour de l'application.

### À différer

| Sujet                                        | Déclencheur                                                     |
| -------------------------------------------- | --------------------------------------------------------------- |
| Création d'un ingrédient hors ligne          | Le besoin : l'API peut répondre un ingrédient existant, donc un autre id. |
| Photos hors ligne                            | Une recette ouverte hors ligne sans sa photo.                   |

## Idées de recettes

Décidé le 2026-12-23.

### Contexte

La maquette de l'Accueil finit par « Idées de recettes », choisies d'après les préférences, le stock et les recettes
pas cuisinées récemment. `GET /recipes` se limite à 20 ingrédients et ne connaît ni les cuisines passées ni le
planning.

### Décision

`GET /me/recipe-ideas` répond `RecipeIdeas` : `items`, 10 `RecipeSummary` au plus, sans pagination.

| Sujet             | Règle                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `today`           | Obligatoire : la date locale de l'appelant.                                                 |
| Préférences       | `diet`, `excludedAllergens` et `excludedIngredientIds`, comme dans `GET /recipes`.          |
| Cuisinée          | Écartée si une session de cuisine a été terminée, ou un retrait du stock fait et non annulé, depuis moins de 14 jours. |
| Planifiée         | Écartée si un repas de l'appelant l'a prévue depuis moins de 14 jours, aujourd'hui ou plus tard. Un repas passé compte comme cuisiné, même sans « Terminer ». |
| Ordre             | Nombre d'ingrédients à consommer bientôt, décroissant ; puis manquants, croissant ; puis note moyenne, décroissante, sans note en dernier ; puis `id`. |
| À consommer bientôt | Un lot en stock dont la date limite est dans 3 jours ou moins, ou passée : la règle de « À consommer bientôt » de l'Accueil. |
| Manquants         | Ingrédients de la recette ni en stock ni basiques. La quantité en stock n'est pas comparée au besoin. |
| Aucune idée       | `items` vide : la section de l'Accueil est masquée.                                         |

### Mise en œuvre

- Module `recipe-ideas` : une seule requête, des sous-requêtes corrélées à la recette, hors transaction, comme la
  recherche.
- Les conditions sur les ingrédients (`src/recipes/recipe-ingredient-conditions.ts`) et les paramètres des
  préférences (`src/recipes/food-preference-schema.ts`) sont communs à la recherche ; `withStockLeft` l'est au stock.

### Côté application

- `useRecipeIdeas` relit les idées à chaque retour sur l'Accueil, et non après chaque écriture : elles dépendent du
  stock, du planning, des cuisines, des notes et des recettes.
- Une préférence modifiée fait disparaître les idées précédentes jusqu'à la réponse suivante : une recette tout juste
  exclue ne reste pas affichée.

### Comportement vérifié

Appels sur l'application, base de développement, `today=2026-12-23` ; le curry de lentilles est planifié ce jour-là.

| Cas                              | Résultat                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------- |
| Sans préférences                 | Velouté de potimarron, Tarte aux poireaux, Pain perdu, Bœuf bourguignon         |
| `diet=VEGETARIAN`                | Les trois premières                                                             |
| `diet=VEGAN`                     | Aucune : seul le curry convient, et il est planifié                             |
| `excludedAllergens=GLUTEN` ; beurre exclu | Velouté de potimarron, Bœuf bourguignon                                |
| `today=2027-01-06`               | Le curry revient, 14 jours après son repas ; la tarte passe devant, les œufs étant périmés |
| Sans `today` ; `diet=OMNIVORE`   | 422                                                                             |

### Alternatives écartées

- **`GET /recipes` appelée par l'application** avec les ingrédients du stock : au plus 20, et rien pour écarter les
  recettes cuisinées ou planifiées.
- **Recettes récentes placées en dernier** : la section répéterait ce qui vient d'être mangé dès que peu de recettes
  conviennent.

### À différer

| Sujet                       | Déclencheur                                                                  |
| --------------------------- | ---------------------------------------------------------------------------- |
| Rotation quotidienne        | Les mêmes idées d'un jour à l'autre quand rien ne change.                    |
| Quantités en stock          | Le même que pour la recherche par ingrédients.                               |
| Tri d'un stock vide         | Des recettes courtes toujours devant : sans stock, elles ont le moins de manquants. |

## Photos

Décidé le 2026-12-23.

### Contexte

Le formulaire de recette a une zone de photo, et les cartes, le détail et les tuiles de Search affichent une
image quand l'API en donne une. Aucune route n'en recevait : `recipe.photo_url` et `dish_type.image_url` ne
contenaient que des adresses externes, écrites par le seed.

### Décision

| Sujet       | Comportement                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| Stockage    | PostgreSQL : une table `photo`, avec la photo en deux tailles (`bytea`). Commune aux recettes et aux types de plat. |
| Envoi       | `PUT /me/photos/{id}` (`uploadPhoto`), corps `image/jpeg` de 10 Mio au plus, `id` UUIDv7 choisi par le client. 204, au rejeu aussi : la première photo est gardée. |
| Refus       | `id` pris par un autre : 409 `id-conflict`. Trop grande : 413. Autre type de contenu : 415. JPEG illisible : 422. |
| Traitement  | Réencodée en JPEG de 1 600 et 600 px au plus dans leur plus grand côté, remise à l'endroit, sans aucune métadonnée, position GPS comprise. L'original n'est pas gardé. |
| Recette     | `photoId` dans `CreateRecipe`, `RecipePatch` et `Recipe`. La photo est à l'auteur et sur aucune autre recette ; sinon 422 sur `/photoId`. |
| Lecture     | `GET /photos/{id}?size=large\|small` (`getPhoto`), sans session : une balise d'image n'envoie pas de jeton. |
| Cache       | `public, max-age=31536000, immutable` : une photo ne change jamais, une autre la remplace sous un autre `id`. Une réponse d'erreur garde `no-store`. |
| Adresse     | `photoUrl` et `imageUrl` sont relatives à l'API : `/photos/{id}?size=…`, `small` dans les listes et les types de plat, `large` dans `Recipe`. |
| Suppression | Une photo remplacée, retirée ou dont la recette est supprimée est effacée dans la même transaction.      |

### Mise en œuvre

| Fichier                              | Rôle                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------- |
| `src/database/schema/photo-table.ts` | `kind:entity` ; `created_by_user_id` est `null` pour une photo du référentiel, et `on delete cascade`. |
| `src/photos/photo-sizes.ts`          | `sharp` : deux tailles, 50 mégapixels au plus ; tous les décodeurs de libvips sont bloqués, sauf celui du JPEG en mémoire. |
| `src/photos/photo-url.ts`            | `photoUrlOf` : seul endroit qui compose l'adresse d'une photo.                       |
| `src/common/http/jpeg-parser.ts`     | Parser `image/jpeg`, avec sa propre limite ; celle des autres corps reste de 1 Mio.  |
| `src/auth/public-route.ts`           | `@publicRoute()` (section « Authentification »), que lit aussi le guard de développement. |
| `assets/photos/`                     | Photos CC0 du seed, avec leurs auteurs et leurs sources.                            |

`recipe.photo_id` et `dish_type.photo_id` sont en `on delete set null`. Les listes ne lisent que l'identifiant :
les octets ne quittent la base que par `GET /photos/{id}`.

### Comportement vérifié

Appels sur l'application, base de développement.

| Cas                                               | Résultat                                             |
| ------------------------------------------------- | ---------------------------------------------------- |
| JPEG de 4 000 × 3 000 px, tourné, avec position GPS | 204 ; servi droit en 1 200 × 1 600 et 450 × 600, sans Exif |
| JPEG de 9,9 Mo ; même `id` une seconde fois        | 204 en 0,2 s ; 204                                   |
| 10 Mio dépassés ; PNG, JSON ou corps absent ; octets quelconques | 413 ; 415 ; 422                       |
| Photo d'un autre auteur, ou déjà sur une recette   | 422 sur `/photoId`                                   |
| Photo remplacée, retirée, recette supprimée        | L'ancienne photo répond 404                          |

### Conséquences

- La base et ses sauvegardes grossissent de quelques centaines de kilooctets par photo (0,2 Mo en moyenne dans le seed).
- L'adresse d'une photo suffit pour la lire ; son identifiant n'est pas secret, puisque toute session lit les recettes.
- Un cache peut garder une photo effacée jusqu'à un an.
- Une photo envoyée sans que la recette soit enregistrée reste en base, sans recette.

### Application

- La photo choisie est réduite à 1 600 px et enregistrée en JPEG sur l'appareil (`mobile/src/photos/pick-photo.ts`),
  quel que soit son format d'origine. Seul l'appareil photo demande une autorisation.
- Son `id` est tiré quand elle est choisie. « Enregistrer » l'envoie, puis envoie la recette ; un nouvel essai renvoie
  les mêmes identifiants.
- `PATCH /recipes/{id}` ne porte `photoId` que si la photo a changé depuis l'ouverture du formulaire. Remplacée entre-temps
  depuis un autre appareil, l'ancienne n'existe plus : la renvoyer ferait refuser « Garder ma version » en 422.
- `toImageUrl` complète l'adresse relative d'une image avec celle de l'API.
- Limites : pas de recadrage (iOS n'offre qu'un carré) ; sur Android, une photo prise pendant que le système ferme
  l'application est perdue.

### Alternatives écartées

- **Stockage objet (S3, R2)** : un compte, des clés et un service de plus, sans besoin de volume aujourd'hui.
  `photoUrlOf` pourra rendre des adresses absolues le jour venu.
- **Fichiers sur le disque de l'API** : perdus au redéploiement d'un conteneur sans volume, et hors des sauvegardes
  et des transactions de la base.
- **`multipart/form-data`** : une dépendance et un format de plus pour un seul fichier.
- **Photo dans le corps de la recette**, en base64 : un tiers plus lourde, et renvoyée à chaque nouvel essai.

### À différer

| Sujet                         | Déclencheur                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------- |
| Purge des photos sans recette | Le planificateur des purges (`TODO.md`).                                          |
| Limite d'envois par utilisateur | La connexion : d'autres utilisateurs que celui de développement.                |
| Stockage objet, CDN           | Une base trop lourde à sauvegarder, ou des lectures d'images qui chargent l'API.  |
| Plusieurs photos, photos d'étapes | Leur place dans les maquettes.                                                |

## Administration

Décidé le 2026-12-30.

### Contexte

Corriger un ingrédient, retirer une recette ou fermer un compte demandait une requête SQL. Le catalogue importé
compte des dizaines de milliers d'ingrédients, dont beaucoup au régime ou aux allergènes inconnus.

### Décision

| Sujet            | Choix                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| Routes           | Sous `/admin/…`, étiquette `admin` de la spec. Le client généré de l'application les exclut (`mobile/kubb.config.ts`). |
| Administrateur   | Compte dont l'adresse vérifiée figure dans `ADMIN_EMAILS`. Vide : personne. `AdministratorGuard` répond 403 `administrator-required` aux autres. |
| Site             | `admin/`, servi sous `/admin/` du domaine de l'application : mêmes passkeys, même origine que l'API, pas de CORS. |
| Session          | En mémoire de la page seulement : la recharger redemande la passkey.                                       |
| Ingrédients      | `If-Match` obligatoire. Une correction fixe `ingredient.curated_at` ; l'import laisse alors la fiche en l'état et la compte dans `keptCount`. |
| Suppression d'un ingrédient | Refusée (409 `ingredient-in-use`) s'il sert à une recette, même supprimée, un stock ou une liste de courses. |
| Recettes         | Les règles et l'écriture de `RecipesService`, avec la politique `allowAdministrator` à la place de `requireAuthor`. |
| Comptes          | Lister, déconnecter partout, supprimer comme le ferait son titulaire. Ni un invité à déconnecter (409 `account-required`), ni son propre compte à supprimer (409 `own-account`). |

### Conséquences

- Nommer ou retirer un administrateur demande de changer une variable et de redémarrer l'API.
- Une session déjà ouverte par un compte retiré de `ADMIN_EMAILS` perd l'accès dès ce redémarrage.
- Déconnecter un compte révoque ses sessions ; un jeton d'accès déjà émis vit encore quelques minutes.
- Aucun journal ne garde qui a changé quoi, hors des logs de l'API.

### Alternatives écartées

- **Colonne de rôle** : il faudrait du SQL pour nommer le premier administrateur, et une fuite d'écriture en
  donnerait le rôle.
- **AdminJS, Retool ou Drizzle Studio** : ils écrivent dans les tables sans passer par les services, donc sans les
  règles, les versions ni la suppression des photos.
- **Écrans dans l'application mobile** : ils seraient livrés à tous, et un tableau y tient mal.

### À différer

| Sujet                                    | Déclencheur                                      |
| ---------------------------------------- | ------------------------------------------------ |
| Unités et saisons d'un ingrédient        | Le besoin de les corriger à la main.             |
| Ajout d'une photo à la recette d'un autre | Une demande : aujourd'hui, seul le retrait existe. |
| Rôles, journal des actions               | Un second administrateur.                        |

# Signaux pour le plugin ESLint

food sert à éprouver la configuration de `@elindorath/eslint-plugin`. Ce fichier consigne les erreurs de lint
qui renseignent sur cette configuration, à mesure qu'elles apparaissent.

Chaque signal est classé :

- **Conflit** : deux règles demandent des choses incompatibles.
- **Doublon** : deux règles signalent la même chose.
- **Mauvais défaut** : le réglage du plugin gêne en général.
- **Bibliothèque** ou **type de fichier** : le réglage gêne avec une bibliothèque (Nest, React, TanStack Query,
  Vitest) ou un type de fichier (tests, routes).
- **Projet** : propre à food.
- **Légitime** : l'erreur a amélioré le code.

« Où agir » dit où la correction a sa place : le plugin, la configuration de food, ou le code.

## Signaux ouverts

| Date       | Règle                                                | Contexte                                                                                   | Contournement dans food                                                    | Classement                 | Où agir             |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------- | ------------------- |
| 2026-12-21 | `@typescript-eslint/max-params` (3)                  | Le handler Nest de `PATCH /recipes/{id}` reçoit 5 paramètres décorés (`backend/src/recipes/recipes.controller.ts`). | Directive justifiée.                                        | Bibliothèque (Nest)        | Plugin ou config    |
| 2026-12-21 | `@typescript-eslint/class-methods-use-this`          | Route Nest sans dépendance (`MeController.get`, `backend/src/users/me.controller.ts`).     | Directive justifiée.                                                       | Bibliothèque (Nest)        | Plugin ou config    |
| 2026-12-21 | `unicorn/no-unused-properties`                       | Objet de valeurs par défaut lu par déstructuration, dans un test du backend.               | Test réécrit.                                                              | Faux positif, à reproduire | Plugin              |
| 2026-12-21 | `max-lines`                                          | `backend/src/recipes/recipes.service.spec.ts` dépassait la limite.                         | `callsOf` et `rejectionOf` déplacés dans `src/testing/`.                    | Type de fichier (tests)    | Config              |
| 2026-12-21 | `import-x/max-dependencies` (10)                     | Routes du mobile, qui assemblent hooks et composants. Le backend la désactive déjà pour ses racines de composition. | Route du formulaire découpée en trois fichiers ; chargement du détail sorti dans un composant. | Type de fichier (routes)   | Config              |
| 2026-12-21 | `max-statements` (10)                                | Composant de route du détail de recette : chaque appel de hook compte.                     | Code découpé.                                                              | Bibliothèque (React)       | Config              |
| 2026-12-21 | `@typescript-eslint/only-throw-error`                | `allowRethrowing: false` refuse de relancer l'erreur attrapée dans un `catch`.             | `try`/`catch` retiré.                                                      | Mauvais défaut             | Plugin              |
| 2026-12-21 | `unicorn/name-replacements`                          | Noms imposés par TanStack Query : `mutationFn`, puis `getNextPageParam`, `initialPageParam` et `pageParam` des requêtes paginées. | `allowNames` dans `mobile/eslint.config.ts`.                | Bibliothèque (TanStack Query) | Plugin ou config |
| 2026-12-21 | `@typescript-eslint/naming-convention`               | Clé `ETag` dans les en-têtes des tests du mobile ; le backend l'autorise dans sa config.   | En-têtes écrits en tableau de paires.                                      | Projet                     | Config (mobile)     |
| 2026-12-21 | `unicorn/no-unreadable-new-expression`               | `new URL(request.url).pathname` dans un stub de test du mobile.                            | `request.url.replace(API_URL, '')`, moins sûr qu'une analyse d'URL.        | Mauvais défaut             | Plugin              |
| 2026-12-21 | `@typescript-eslint/no-unsafe-assignment`            | Matchers asymétriques de Vitest (`expect.stringContaining`, `expect.any(String)`), typés `any`. | Assertions séparées, ou booléen calculé avant l'assertion.            | Bibliothèque (Vitest)      | Config (tests)      |
| 2026-12-21 | `@typescript-eslint/consistent-indexed-object-style` | Réglé sur `index-signature`, à l'inverse du défaut `record` : refuse `Record<RecipeSort, …>`. | Type indexé `{ [Sort in RecipeSort]: … }`.                              | À trancher                 | Plugin              |
| 2026-12-21 | `zod/require-error-message`                          | `.refine` d'un schéma de curseur, dont `PageCursors` remplace le message par « Invalid cursor ». | Message ajouté.                                                     | Légitime, coût faible      | —                   |
| 2026-12-21 | `sonarjs/no-unused-vars` et `@typescript-eslint/no-unused-vars` | Les deux signalent la même variable `_` d'une boucle `for…of`.                  | Boucle réécrite en fonction récursive.                                     | Doublon                    | Plugin              |
| 2026-12-21 | `unicorn/prefer-await`                               | `await expect(promise.then(idsOf)).resolves…` dans un test.                                | Résultat attendu dans une variable, puis assertion.                        | Légitime                   | —                   |
| 2026-12-21 | `perfectionist/sort-modules`                         | Impose l'ordre alphabétique des fonctions d'un module, même quand une fonction appelle une autre définie plus bas. | Ordre alphabétique.                                     | À trancher                 | Plugin              |
| 2026-12-21 | `@cspell/spellchecker`                               | Titres de recettes en français (« carbonara », « crème », « veau ») dans les tests du backend et de `drizzle-pg-dialect`, vérifiés en anglais seul ; `mobile/**` et `design-system/**` ont déjà `language: 'en,fr'`. | Commentaires `cspell:words` par fichier.                 | Projet                     | Config (`cspell.config.mjs`) |
| 2026-12-21 | `@tanstack/query/infinite-query-property-order` et `perfectionist/sort-objects` | Options d'une requête paginée : TanStack exige `queryFn` avant `getNextPageParam` (inférence du type de page), perfectionist l'ordre alphabétique. Les deux corrigent automatiquement, d'où des corrections circulaires. | Exception `perfectionist/sort-objects` autour de l'objet (`use-recipe-search.ts`). | Conflit | Plugin |
| 2026-12-21 | `@typescript-eslint/promise-function-async`, `@typescript-eslint/require-await` et `unicorn/no-useless-promise-resolve-reject` | Faux `fetch` de test qui renvoie une `Response` : sans `async`, la correction auto l'ajoute ; avec `async` sans `await`, `require-await` refuse ; `return Promise.resolve(…)` est refusé à son tour. | Réponses typées `() => Promise<Response> \| Response`, comme dans les autres tests de routes. | Conflit | Plugin |
| 2026-12-21 | `@eslint-react/use-state`                            | Refuse `setSortOpen` pour l'état `isSortOpen`.                                             | `setIsSortOpen`.                                                           | Légitime                   | —                   |
| 2026-12-21 | `id-denylist`                                        | Paramètre `data` de la fonction `select` de TanStack Query.                                | Renommé `pages`.                                                           | Légitime                   | —                   |
| 2026-12-21 | `unicorn/no-unnecessary-parameters`                  | Paramètre d'un helper de test toujours appelé avec la même valeur.                         | Paramètre retiré.                                                          | Légitime                   | —                   |
| 2026-12-21 | `sonarjs/no-duplicate-string` (2)                    | `@Controller('dish-types')` et `@ApiTags('dish-types')` : le seuil de 2 refuse la paire, alors que `'units'` passe parce que la règle ignore les chaînes de moins de 10 caractères. | Constante `RESOURCE` (`backend/src/dish-types/dish-types.controller.ts`). | Bibliothèque (Nest)        | Plugin ou config    |
| 2026-12-21 | `unicorn/consistent-boolean-name`                    | Refuse `isRetired` pour une expression Drizzle `SQL<boolean>` (`isNotNull(…)`), qui n'est pas un booléen JavaScript (`backend/src/meal-plan/meal-plan.repository.ts`). | Renommée `retiredDishType`.                                                | Bibliothèque (Drizzle)     | Plugin ou config    |
| 2026-12-21 | `@eslint-react/immutability`                         | Refuse `changes.add(…)` dans un composant (« This modifies 'changes' ») : un appel de méthode nommée `add` est pris pour une mutation, comme `Set.add`, alors que `changes` est l'objet renvoyé par un hook (`mobile/src/navigation/planning-route/planning-route.tsx`). | Méthode renommée `plan`.                                                   | Faux positif               | Plugin ou config    |
| 2026-12-21 | `unicorn/no-non-function-verb-prefix`                | Refuse `addStyles`, les styles du bouton « Ajouter » : « add » y est un nom, pas un verbe (`mobile/src/components/planning/meal-slot.tsx`). | Renommés `dashedButtonStyles`.                                             | Faux positif               | Plugin ou config    |
| 2026-12-21 | `@tanstack/query/mutation-property-order` et `perfectionist/sort-objects` | Options d'une mutation optimiste : TanStack exige `onMutate`, `onError`, puis `onSettled` (inférence du contexte), perfectionist l'ordre alphabétique. | Options réunies dans un objet construit par une fonction, puis étalé dans `useMutation` (`mobile/src/services/api/use-planning-changes.ts`). | Conflit | Plugin |
| 2026-12-21 | `react/no-unused-prop-types` et `@eslint-react/no-unused-props` | Les deux signalent la même prop `key` d'un type d'élément de liste, que React ne transmet pas au composant. | Prop renommée `id`.                                                        | Doublon                    | Plugin              |

## Plugins du monorepo

| Date       | Règle                                         | Contexte                                                                                   | Contournement dans food                                    | Classement     | Où agir                              |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | -------------- | ------------------------------------ |
| 2026-12-21 | `drizzle-pg-dialect/require-dialect-arguments` | `.orderBy(orderBy)`, où `orderBy` est un `sortKeys(...)` lu dans un objet indexé par le tri : la règle ne reconnaît qu'un appel direct. | `.orderBy(sortKeys(...keys[sort]))`. | Faux positif   | `eslint-plugin-drizzle-pg-dialect`   |

## Choix déjà tranchés

Ces règles restent telles quelles ; le code de food s'y adapte. Leurs nouvelles occurrences ne sont pas des signaux.

- `zod/prefer-tuple-over-array-length` : `.max(n)` et `.min(a).max(b)` reçoivent une directive.
- `@typescript-eslint/init-declarations` : fixtures `test.extend` plutôt que `let` et `beforeEach`.
- `vitest/require-top-level-describe` (`maxNumberOfTopLevelDescribes: 1`), `vitest/prefer-expect-assertions`,
  `vitest/valid-title` (`^should`), `unicorn/numeric-separators-style`, `@typescript-eslint/no-magic-numbers`,
  `@stylistic/member-delimiter-style`.
- Options de Nest : directive justifiée `no-unsafe-class-instance-assignment`.

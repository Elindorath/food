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

Signaux qui attendent une décision ou une analyse.

| Date       | Règle                                                | Contexte                                                                                   | Contournement dans food                                                    | Classement                 | Où agir             |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------- | ------------------- |
| 2026-12-21 | `@typescript-eslint/no-unsafe-assignment`            | Matchers asymétriques de Vitest (`expect.stringContaining`, `expect.any(String)`), typés `any` : `toStrictEqual({ id: expect.any(String) })` est signalé, tout comme un objet attendu déclaré à part. | Assertions séparées, ou booléen calculé avant l'assertion. | Bibliothèque (Vitest), à trancher | Plugin (désactivée dans les tests TypeScript) ou config (tests) |
| 2026-12-21 | `@typescript-eslint/consistent-indexed-object-style` | Réglé sur `index-signature`, à l'inverse du défaut `record` : refuse `Record<RecipeSort, …>`. | Type indexé `{ [Sort in RecipeSort]: … }`.                              | À trancher                 | Plugin              |
| 2026-12-21 | `perfectionist/sort-modules`                         | Impose l'ordre alphabétique des fonctions d'un module, même quand une fonction appelle une autre définie plus bas. | Ordre alphabétique.                                     | À trancher                 | Plugin              |
| 2026-12-21 | `sonarjs/no-duplicate-string` (2)                    | `@Controller('dish-types')` et `@ApiTags('dish-types')` : le seuil de 2 refuse la paire. La règle ignore les chaînes de moins de 10 caractères et celles d'un seul mot, d'où `'units'` et `'ingredients'` acceptés. Le tag Swagger n'est pas la route : `@Controller('me')` va avec `@ApiTags('users')` ou `@ApiTags('recipes')`. | Constante `RESOURCE` (`backend/src/dish-types/dish-types.controller.ts`). | À surveiller | Plugin si le cas revient (`threshold: 3` pour Nest) |
| 2026-12-22 | `sonarjs/no-duplicate-string` (2)                    | Retour du cas précédent : `'validation-failed'`, un code de `ProblemCode` (union de littéraux typée), passé deux fois à `new ProblemException(…)`. Le type garde déjà la valeur, la constante n'ajoute rien. | Constante `VALIDATION_FAILED` (`backend/src/cooking-sessions/cooking-sessions.service.ts`). | À surveiller | Plugin (`threshold: 3`, ou ignorer les littéraux d'un type union) |
| 2026-12-21 | `@eslint-react/immutability`                         | Refuse `changes.add(…)` dans un composant (« This modifies 'changes' ») : un appel de méthode nommée `add` est pris pour une mutation, comme `Set.add`, alors que `changes` est l'objet renvoyé par un hook (`mobile/src/navigation/planning-route/planning-route.tsx`). | Méthode renommée `plan`.                                                   | Faux positif               | Plugin ou config    |
| 2026-12-21 | `unicorn/no-non-function-verb-prefix`                | Refuse `addStyles`, les styles du bouton « Ajouter » : « add » y est un nom, pas un verbe (`mobile/src/components/planning/meal-slot.tsx`). | Renommés `dashedButtonStyles`.                                             | Faux positif               | Plugin ou config    |
| 2026-12-21 | `react/no-unused-prop-types` et `@eslint-react/no-unused-props` | Les deux signalent la même prop `key` d'un type d'élément de liste, que React ne transmet pas au composant. | Prop renommée `id`.                                                        | Doublon                    | Plugin              |
| 2026-12-22 | `unicorn/no-array-sort`                              | Impose `Array#toSorted()`, absent de Hermes (moteur de l'app, `hermes-compiler` 0.14) : « undefined is not a function » au rendu de l'Accueil. TypeScript l'accepte et les tests, sous Node, passent. | `.sort()` sur la copie faite par `filter`, avec une directive (`mobile/src/components/home/home.ts`). | Bibliothèque (React Native) | Plugin : désactiver la règle dans l'environnement `native` tant que Hermes n'a pas `toSorted` ; vérifier aussi `toReversed`, `toSpliced` et `with`. |

## Signaux traités

Signaux dont la correction est décidée. « Résolution » dit ce qui a changé ou reste à faire. Les corrections du
plugin viennent de Elindorath/eslint-plugin#583, que food utilise depuis Elindorath/food#18.

| Date       | Règle                                                | Contexte                                                                                   | Contournement dans food                                                    | Classement                 | Résolution          |
| ---------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------------- | ------------------- |
| 2026-12-21 | `@typescript-eslint/max-params` (3)                  | Le handler Nest de `PATCH /recipes/{id}` reçoit 5 paramètres décorés (`backend/src/recipes/recipes.controller.ts`). | Directive justifiée.                                        | Bibliothèque (Nest)        | Config du backend : bloc `files: ['**/*.controller.ts']`, le plugin n'ayant pas de type de fichier pour les contrôleurs. À ajouter. |
| 2026-12-21 | `@typescript-eslint/class-methods-use-this`          | Route Nest sans dépendance (`MeController.get`, `backend/src/users/me.controller.ts`).     | Directive justifiée.                                                       | Bibliothèque (Nest)        | Même bloc de la config du backend. À ajouter. |
| 2026-12-21 | `unicorn/no-unused-properties`                       | Objet de valeurs par défaut lu par déstructuration, dans un test du backend.               | Test réécrit.                                                              | Non reproduit              | Ni la déstructuration avec valeurs par défaut ni la déstructuration d'objet ne déclenchent la règle. À rouvrir si le cas revient. |
| 2026-12-21 | `max-lines`                                          | `backend/src/recipes/recipes.service.spec.ts` dépassait la limite.                         | `callsOf` et `rejectionOf` déplacés dans `src/testing/`.                    | Type de fichier (tests)    | Config de food.     |
| 2026-12-21 | `import-x/max-dependencies` (10)                     | Routes du mobile, qui assemblent hooks et composants. Le backend la désactive déjà pour ses racines de composition. | Route du formulaire découpée en trois fichiers ; chargement du détail sorti dans un composant. | Type de fichier (routes)   | Config du mobile.   |
| 2026-12-21 | `max-statements` (10)                                | Composant de route du détail de recette : chaque appel de hook compte.                     | Code découpé.                                                              | Bibliothèque (React)       | Config du mobile.   |
| 2026-12-21 | `@typescript-eslint/only-throw-error`                | `allowRethrowing: false` refuse de relancer l'erreur attrapée dans un `catch`.             | `try`/`catch` retiré.                                                      | Mauvais défaut             | Plugin : `allowRethrowing: true` (Elindorath/eslint-plugin#583). Le `try`/`catch` peut revenir s'il avait une utilité. |
| 2026-12-21 | `unicorn/name-replacements`                          | Noms imposés par TanStack Query : `mutationFn`, puis `getNextPageParam`, `initialPageParam` et `pageParam` des requêtes paginées. | `allowNames` dans `mobile/eslint.config.ts`.                | Bibliothèque (TanStack Query) | Plugin : noms de TanStack Query autorisés (Elindorath/eslint-plugin#583). Noms retirés de `allowNames` dans `mobile/eslint.config.ts` (Elindorath/food#18). |
| 2026-12-21 | `@typescript-eslint/naming-convention`               | Clé `ETag` dans les en-têtes des tests du mobile ; le backend l'autorise dans sa config.   | En-têtes écrits en tableau de paires.                                      | Projet                     | Config du mobile.   |
| 2026-12-21 | `unicorn/no-unreadable-new-expression`               | `new URL(request.url).pathname` dans un stub de test du mobile.                            | `request.url.replace(API_URL, '')`, moins sûr qu'une analyse d'URL.        | Légitime                   | Code : la règle accepte `const url = new URL(request.url)` puis `url.pathname`, à préférer au `replace`. |
| 2026-12-21 | `zod/require-error-message`                          | `.refine` d'un schéma de curseur, dont `PageCursors` remplace le message par « Invalid cursor ». | Message ajouté.                                                     | Légitime, coût faible      | Rien à changer.     |
| 2026-12-21 | `sonarjs/no-unused-vars` et `@typescript-eslint/no-unused-vars` | Les deux signalent la même variable `_` d'une boucle `for…of`.                  | Boucle réécrite en fonction récursive.                                     | Doublon                    | Plugin : `sonarjs/no-unused-vars` désactivée (Elindorath/eslint-plugin#583). `@typescript-eslint/no-unused-vars` signale toujours `_` : la réécriture reste. |
| 2026-12-21 | `unicorn/prefer-await`                               | `await expect(promise.then(idsOf)).resolves…` dans un test.                                | Résultat attendu dans une variable, puis assertion.                        | Légitime                   | Rien à changer.     |
| 2026-12-21 | `@cspell/spellchecker`                               | Titres de recettes en français (« carbonara », « crème », « veau ») dans les tests du backend et de `drizzle-pg-dialect`, vérifiés en anglais seul ; `mobile/**` et `design-system/**` ont déjà `language: 'en,fr'`. | Commentaires `cspell:words` par fichier.                 | Projet                     | Config (`cspell.config.mjs`). |
| 2026-12-21 | `@tanstack/query/infinite-query-property-order` et `perfectionist/sort-objects` | Options d'une requête paginée : TanStack exige `queryFn` avant `getNextPageParam` (inférence du type de page), perfectionist l'ordre alphabétique. Les deux corrigent automatiquement, d'où des corrections circulaires. | Exception `perfectionist/sort-objects` autour de l'objet (`use-recipe-search.ts`). | Conflit | Plugin : perfectionist ne trie plus les objets passés à `infiniteQueryOptions`, `useInfiniteQuery`, `useSuspenseInfiniteQuery` et `useMutation` (Elindorath/eslint-plugin#583). Exception retirée de `use-recipe-search.ts` (Elindorath/food#18). |
| 2026-12-21 | `@typescript-eslint/promise-function-async`, `@typescript-eslint/require-await` et `unicorn/no-useless-promise-resolve-reject` | Faux `fetch` de test qui renvoie une `Response` : sans `async`, la correction auto l'ajoute ; avec `async` sans `await`, `require-await` refuse ; `return Promise.resolve(…)` est refusé à son tour. | Réponses typées `() => Promise<Response> \| Response`, comme dans les autres tests de routes. | Conflit | Plugin : `require-await` désactivée (Elindorath/eslint-plugin#583). Les faux `fetch` peuvent s'écrire `async () => response`. |
| 2026-12-21 | `@eslint-react/use-state`                            | Refuse `setSortOpen` pour l'état `isSortOpen`.                                             | `setIsSortOpen`.                                                           | Légitime                   | Rien à changer.     |
| 2026-12-21 | `id-denylist`                                        | Paramètre `data` de la fonction `select` de TanStack Query.                                | Renommé `pages`.                                                           | Légitime                   | Rien à changer.     |
| 2026-12-21 | `unicorn/no-unnecessary-parameters`                  | Paramètre d'un helper de test toujours appelé avec la même valeur.                         | Paramètre retiré.                                                          | Légitime                   | Rien à changer.     |
| 2026-12-21 | `unicorn/consistent-boolean-name`                    | Refuse `isRetired` pour une expression Drizzle `SQL<boolean>` (`isNotNull(…)`), qui n'est pas un booléen JavaScript (`backend/src/meal-plan/meal-plan.repository.ts`). | Renommée `retiredDishType`.                                                | Légitime                   | Rien à changer : un `SQL<boolean>` est un objet, toujours vrai dans un `if`, et l'option `wrappers` ne peut pas désigner son type, porté par `_.type`. |
| 2026-12-21 | `@tanstack/query/mutation-property-order` et `perfectionist/sort-objects` | Options d'une mutation optimiste : TanStack exige `onMutate`, `onError`, puis `onSettled` (inférence du contexte), perfectionist l'ordre alphabétique. | Options réunies dans un objet construit par une fonction, puis étalé dans `useMutation` (`mobile/src/services/api/use-planning-changes.ts`). | Conflit | Plugin : même exception que pour les requêtes paginées (Elindorath/eslint-plugin#583). Ensuite, les options peuvent revenir en littéral dans `useMutation`. |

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

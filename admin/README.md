# Administration

Site réservé aux administrateurs : ingrédients, recettes et comptes. React, Vite et TanStack Query ; le client de
l'API est généré par Kubb depuis `backend/openapi.json`. Les choix sont dans `backend/DECISIONS.md`, section
« Administration ».

## En développement

Dans `backend/.env` :

| Variable              | Valeur                                                               |
| --------------------- | -------------------------------------------------------------------- |
| `ADMIN_EMAILS`        | Adresse d'un compte de la base, `alice@example.com` après le seed    |
| `DEV_SESSION_USER_ID` | Identifiant de ce compte, pour entrer sans se connecter              |
| `PASSKEY_ORIGINS`     | `http://localhost:5180`, pour se connecter plutôt avec une passkey   |

```bash title="Depuis la racine du dépôt"
yarn workspace @food/backend db:migrate
yarn dev:backend
yarn dev:admin
```

Le site répond sur `http://localhost:5180/admin/` et transmet `/api` à `http://localhost:10000`.

## Organisation

| Dossier                              | Contenu                                                    |
| ------------------------------------ | ---------------------------------------------------------- |
| `src/ingredients`, `recipes`, `users` | Les pages d'une rubrique                                  |
| `src/session`                        | Connexion, et renouvellement des jetons gardés en mémoire  |
| `src/routing`                        | Adresses `#/rubrique/identifiant?filtre=…`                 |
| `src/api/gen`                        | Client généré : `yarn workspace @food/admin kubb generate`  |

En ligne, l'image `web` contient le site : `deploy/staging/README.md`.

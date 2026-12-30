import { IngredientsPage } from './ingredients/ingredients-page'
import { IngredientPage } from './ingredients/ingredient-page'
import { NewIngredientPage } from './ingredients/new-ingredient-page'
import { OverviewPage } from './overview-page'
import { RecipesPage } from './recipes/recipes-page'
import { RecipePage } from './recipes/recipe-page'
import { useRoute } from './routing/use-route'
import { UsersPage } from './users/users-page'

import type { AdminSummary } from './api/gen/types/AdminSummary'

type SectionProperties = { readonly summary: AdminSummary; }

/** The page of the address. */
const Section = ({ summary }: SectionProperties) => {
  const { id, section } = useRoute()

  switch (section) {
    case 'ingredients': {
      if (id === 'new') {
        return <NewIngredientPage />
      }

      return id === undefined ? <IngredientsPage /> : <IngredientPage id={id} key={id} />
    }

    case 'recipes': {
      return id === undefined ? <RecipesPage /> : <RecipePage id={id} key={id} />
    }

    case 'users': {
      return <UsersPage />
    }

    default: {
      return <OverviewPage summary={summary} />
    }
  }
}

export { Section }

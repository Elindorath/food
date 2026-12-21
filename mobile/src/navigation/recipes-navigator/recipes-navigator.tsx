import { useLingui } from '@lingui/react/macro'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useQuery } from '@tanstack/react-query'

import { RecipeListScreen } from '@/screens/recipe-list-screen/recipe-list-screen'
import { listMyRecipesQueryOptions } from '@/services/api/gen/hooks/useListMyRecipes'
import { toRecipeSummary } from '@/services/api/to-recipe-summary'

import { SearchRoute } from '../search-route/search-route'
import type { RecipesStackParameterList, RootStackParameterList } from '../types'

import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { RecipeSummaryPage } from '@/services/api/gen/types/RecipeSummaryPage'

const Stack = createNativeStackNavigator<RecipesStackParameterList>()

type RecipeListRouteProps = CompositeScreenProps<
  NativeStackScreenProps<RecipesStackParameterList, 'recipeList'>,
  NativeStackScreenProps<RootStackParameterList>
>

// Shows the first page of the recipes only.
const RecipeListRoute = ({ navigation, route }: RecipeListRouteProps) => {
  const { t } = useLingui()
  const { data: recipes = [], isError, isPending, refetch } = useQuery({ ...listMyRecipesQueryOptions(), select: selectRecipes })

  return (
    <RecipeListScreen
      isError={isError}
      isLoading={isPending}
      onAddRecipe={
        () => {
          navigation.navigate('recipeForm')
        }
      }
      onDismissToast={
        () => {
          navigation.setParams({ notice: undefined })
        }
      }
      onOpenSearch={
        () => {
          navigation.navigate('search')
        }
      }
      onRecipePress={
        (id) => {
          navigation.navigate('recipeDetail', { recipeId: id })
        }
      }
      onRetry={
        () => {
          void refetch()
        }
      }
      recipes={recipes}
      toast={route.params?.notice === 'recipeDeleted' ? { message: t`Recette supprimée`, variant: 'success' } : undefined}
    />
  )
}

const RecipesNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen component={RecipeListRoute} name="recipeList" />
      <Stack.Screen component={SearchRoute} name="search" />
    </Stack.Navigator>
  )
}


const selectRecipes = (page: RecipeSummaryPage) => {
  return page.items.map((recipe) => {
    return toRecipeSummary(recipe)
  })
}

export { RecipeListRoute, RecipesNavigator }

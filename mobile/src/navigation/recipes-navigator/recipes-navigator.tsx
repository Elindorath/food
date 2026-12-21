import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useQuery } from '@tanstack/react-query'

import { RecipeListScreen } from '@/screens/recipe-list-screen/recipe-list-screen'
import { SearchScreen } from '@/screens/search-screen/search-screen'
import { listMyRecipesQueryOptions } from '@/services/api/gen/hooks/useListMyRecipes'
import { toRecipeSummary } from '@/services/api/to-recipe-summary'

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
const RecipeListRoute = ({ navigation }: RecipeListRouteProps) => {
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

const SearchRoute = ({ navigation }: NativeStackScreenProps<RecipesStackParameterList, 'search'>) => {
  return (
    <SearchScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      autoFocus
    />
  )
}


const selectRecipes = (page: RecipeSummaryPage) => {
  return page.items.map((recipe) => {
    return toRecipeSummary(recipe)
  })
}

export { RecipeListRoute, RecipesNavigator, SearchRoute }

import { useLingui } from '@lingui/react/macro'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { RecipeListScreen } from '@/screens/recipe-list-screen/recipe-list-screen'
import { listMyRecipesQueryOptions } from '@/services/api/gen/hooks/useListMyRecipes'
import { toRecipeSummary } from '@/services/api/to-recipe-summary'
import { useReadState } from '@/services/api/use-read-state'
import { useRecipePreloading } from '@/services/api/use-recipe-preloading'

import { SearchRoute } from '../search-route/search-route'
import type { RecipesStackParameterList, RootStackParameterList } from '../types'

import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { ScreenToast } from '@/components/floating-toast'
import type { RecipeSummaryPage } from '@/services/api/gen/types/RecipeSummaryPage'

const Stack = createNativeStackNavigator<RecipesStackParameterList>()

type RecipeListRouteProps = CompositeScreenProps<
  NativeStackScreenProps<RecipesStackParameterList, 'recipeList'>,
  NativeStackScreenProps<RootStackParameterList>
>

// Shows the first page of the recipes only, each of which then opens offline.
const RecipeListRoute = ({ navigation, route }: RecipeListRouteProps) => {
  const { t } = useLingui()
  const list = useQuery({ ...listMyRecipesQueryOptions(), select: selectRecipes })
  const { hasError, isLoading, offlineSince } = useReadState(list)
  const [isOfflineToastVisible, setIsOfflineToastVisible] = useState(false)

  useRecipePreloading(list.data)

  const toastOf = (): ScreenToast | undefined => {
    if (isOfflineToastVisible) {
      return { message: t`Indisponible hors ligne`, variant: 'warning' }
    }

    return route.params?.notice === 'recipeDeleted' ? { message: t`Recette supprimée`, variant: 'success' } : undefined
  }

  return (
    <RecipeListScreen
      isError={hasError}
      isLoading={isLoading}
      isOffline={offlineSince !== undefined}
      onAddRecipe={
        () => {
          if (offlineSince === undefined) {
            navigation.navigate('recipeForm')
          } else {
            setIsOfflineToastVisible(true)
          }
        }
      }
      onDismissToast={
        () => {
          setIsOfflineToastVisible(false)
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
          void list.refetch()
        }
      }
      recipes={list.data}
      toast={toastOf()}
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

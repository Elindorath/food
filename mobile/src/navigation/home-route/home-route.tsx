import { HomeScreen } from '@/screens/home-screen/home-screen'
import { usePlanningChanges } from '@/services/api/use-planning-changes'
import { useProfile } from '@/services/api/use-profile'
import { useRecipeIdeas } from '@/services/api/use-recipe-ideas'

import { usePlanningChangeError } from '../planning-route/use-planning-change-error'
import type { HomeStackParameterList, RootStackParameterList, TabParameterList } from '../types'

import { useHome } from './use-home'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type HomeRouteProps = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParameterList, 'homeRoot'>,
  CompositeScreenProps<BottomTabScreenProps<TabParameterList>, NativeStackScreenProps<RootStackParameterList>>
>

/** Today's meals, the batches to use soon, the shopping list and the recipe ideas; the welcome panels until there is a recipe, a meal or a batch. */
export const HomeRoute = ({ navigation }: HomeRouteProps) => {
  const now = Temporal.Now.plainDateTimeISO()
  const today = now.toPlainDate()
  const home = useHome(today)
  const recipeIdeas = useRecipeIdeas(today)
  const changes = usePlanningChanges()
  const profile = useProfile()
  const changeError = usePlanningChangeError(changes.error)

  const openPlanning = () => {
    navigation.navigate('planning', { weekOf: today.toString() })
  }

  return (
    <HomeScreen
      changeError={changeError}
      expiringItems={home.expiringItems}
      firstName={profile?.name}
      hasError={home.hasError}
      initials={profile?.initials}
      isFirstLaunch={home.isFirstLaunch}
      isLoading={home.isLoading}
      meals={home.meals}
      now={now}
      offlineSince={home.offlineSince}
      onAddMeal={
        (meal) => {
          navigation.navigate('planning', { mealToAdd: meal, weekOf: today.toString() })
        }
      }
      onAddRecipe={
        () => {
          navigation.navigate('recipeForm')
        }
      }
      onChangeMeal={changes.change}
      onCookWithStock={
        () => {
          navigation.navigate('recipes', { initial: false, params: { chooseIngredients: true }, screen: 'search' })
        }
      }
      onDismissError={changes.dismissError}
      onOpenAccount={
        () => {
          navigation.navigate('account')
        }
      }
      onOpenInventory={
        () => {
          navigation.navigate('inventory')
        }
      }
      onOpenItem={
        (itemId) => {
          navigation.navigate('inventory', { itemId })
        }
      }
      onOpenPlanning={openPlanning}
      onOpenRecipe={
        (recipeId) => {
          navigation.navigate('recipeDetail', { recipeId })
        }
      }
      onOpenShoppingList={
        () => {
          navigation.navigate('shoppingList')
        }
      }
      onRemoveMeal={changes.remove}
      onRestoreMeal={
        ({ date, meal, recipe, servings }) => {
          changes.plan({ recipeId: recipe.id, date, meal, servings })
        }
      }
      onRetry={home.retry}
      recipeIdeas={recipeIdeas}
      shoppingList={home.shoppingList}
    />
  )
}

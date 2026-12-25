import { useSettings } from '@/account/settings'
import { startOfWeek } from '@/components/planning/planning'
import { PlanningScreen } from '@/screens/planning-screen/planning-screen'
import { usePlanningChanges } from '@/services/api/use-planning-changes'
import { usePlanningWeek } from '@/services/api/use-planning-week'
import { useReadState } from '@/services/api/use-read-state'

import type { RootStackParameterList, TabParameterList } from '../types'

import { usePlanningChangeError } from './use-planning-change-error'
import { useSlotSearch } from './use-slot-search'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'


type PlanningRouteProps = CompositeScreenProps<
  BottomTabScreenProps<TabParameterList, 'planning'>,
  NativeStackScreenProps<RootStackParameterList>
>

/**
 * The week of the `weekOf` parameter, the current one by default, and the sheet that fills its `mealToAdd`, if any;
 * a recipe added from the sheet gets the default servings.
 */
export const PlanningRoute = ({ navigation, route }: PlanningRouteProps) => {
  const { settings } = useSettings()
  const today = Temporal.Now.plainDateISO()
  const day = Temporal.PlainDate.from(route.params?.weekOf ?? today)
  const weekStart = startOfWeek(day)
  const week = usePlanningWeek(weekStart)
  const { hasError, isLoading, offlineSince } = useReadState(week)
  const changes = usePlanningChanges()
  const changeError = usePlanningChangeError(changes.error)
  const search = useSlotSearch()

  return (
    <PlanningScreen
      changeError={changeError}
      filtersSheet={search.filtersSheet}
      hasError={hasError}
      isLoading={isLoading}
      meals={week.data}
      offlineSince={offlineSince}
      onAddMeal={
        (date, meal, recipeId) => {
          search.recordQuery()
          changes.plan({ recipeId, date, meal, servings: settings.defaultServings })
        }
      }
      onChangeMeal={changes.change}
      onChangeWeek={
        (start) => {
          navigation.setParams({ weekOf: start.toString() })
        }
      }
      onDismissError={changes.dismissError}
      onOpenRecipe={
        (recipeId) => {
          navigation.navigate('recipeDetail', { recipeId })
        }
      }
      onOpenRequestedSlot={
        () => {
          navigation.setParams({ mealToAdd: undefined })
        }
      }
      onOpenSlotSheet={search.reset}
      onRemoveMeal={changes.remove}
      onRestoreMeal={
        ({ date, meal, recipe, servings }) => {
          changes.plan({ recipeId: recipe.id, date, meal, servings })
        }
      }
      onRetry={
        () => {
          void week.refetch()
        }
      }
      requestedSlot={week.data && route.params?.mealToAdd && { date: day, meal: route.params.mealToAdd }}
      search={search.panel}
      today={today}
      weekStart={weekStart}
    />
  )
}

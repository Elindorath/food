import { useSettings } from '@/account/settings'
import { startOfWeek } from '@/components/planning/planning'
import { PlanningScreen } from '@/screens/planning-screen/planning-screen'
import { usePlanningWeek } from '@/services/api/use-planning-week'
import { useReadState } from '@/services/api/use-read-state'

import type { RootStackParameterList, TabParameterList } from '../types'

import { useSlotSearch } from './use-slot-search'
import { useWeekChanges } from './use-week-changes'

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
  const { changes, dismissError, error, filling } = useWeekChanges()
  const search = useSlotSearch()

  return (
    <PlanningScreen
      changeError={error}
      filtersSheet={search.filtersSheet}
      hasError={hasError}
      isFilling={filling.isFilling}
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
      onDismissError={dismissError}
      onFillSlots={
        (slots, onFilled) => {
          filling.fillSlots({ plannedMeals: week.data ?? [], slots }, onFilled)
        }
      }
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
      onRemoveFilled={filling.undo}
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

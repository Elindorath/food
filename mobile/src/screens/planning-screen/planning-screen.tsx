import { ErrorState, Header, ScreenLayout, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { PlanningContent } from '@/components/planning/planning-content'
import { PlanningOverlays } from '@/components/planning/planning-overlays'
import { usePlanningSheets } from '@/components/planning/use-planning-sheets'
import { WeekNavigator } from '@/components/planning/week-navigator'

import type { Except } from 'type-fest'

import type { FilledSlots, Meal, PlannedMeal, PlannedMealChange, Slot } from '@/components/planning/planning'
import type { PlanningToast } from '@/components/planning/planning-overlays'
import type { FiltersSheetState } from '@/components/search/filters-sheet'
import type { SearchPanelProps } from '@/components/search/search-panel'

export type PlanningScreenProps = {

  /** A change could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** The Filtres panel, shown in the sheet that fills a slot while it is open. */
  readonly filtersSheet?: FiltersSheetState;

  /** The shown week could not be loaded; the others stay reachable. */
  readonly hasError?: boolean;

  /** The slots of onFillSlots are being filled. */
  readonly isFilling?: boolean;

  readonly isLoading?: boolean;

  /** Planned meals of any week: the screen shows those of the shown week. */
  readonly meals?: PlannedMeal[];

  /** Date of the shown planning while offline: the screen is read-only. */
  readonly offlineSince?: Temporal.Instant;
  readonly onAddMeal?: (date: Temporal.PlainDate, meal: Meal, recipeId: string) => void;

  readonly onChangeMeal?: (id: string, change: PlannedMealChange) => void;

  /** Called with the first day of the shown week, to load it. */
  readonly onChangeWeek?: (weekStart: Temporal.PlainDate) => void;
  readonly onDismissError?: () => void;

  /** Plans a main course in each slot, then calls `onFilled`: a Toast says so, and offers onRemoveFilled for a few seconds. */
  readonly onFillSlots?: (slots: Slot[], onFilled: (filled: FilledSlots) => void) => void;

  readonly onOpenRecipe?: (recipeId: string) => void;

  /** Called once requestedSlot was handled, its sheet open or not. */
  readonly onOpenRequestedSlot?: () => void;

  /** The sheet that fills an empty slot opens: its search starts afresh. */
  readonly onOpenSlotSheet?: () => void;

  readonly onRemoveFilled?: (mealIds: string[]) => void;

  /** Called at once; the Toast then offers onRestoreMeal for a few seconds. */
  readonly onRemoveMeal?: (id: string) => void;

  readonly onRestoreMeal?: (meal: PlannedMeal) => void;

  readonly onRetry?: () => void;

  /** Slot whose sheet opens at once, as if it was pressed. */
  readonly requestedSlot?: Slot;

  /** Search of the sheet that fills an empty slot. */
  readonly search?: Except<SearchPanelProps, 'onRecipePress'>;

  readonly testID?: string;

  /** Day the week opens on; earlier days of this week start hidden. */
  readonly today?: Temporal.PlainDate;

  /** First day of the shown week, when the parent decides it. */
  readonly weekStart?: Temporal.PlainDate;
}

export const PlanningScreen = ({
  testID,
  changeError,
  filtersSheet,
  hasError = false,
  isFilling = false,
  isLoading = false,
  meals = [],
  offlineSince,
  onAddMeal,
  onChangeMeal,
  onChangeWeek,
  onDismissError,
  onFillSlots,
  onOpenRecipe,
  onOpenRequestedSlot,
  onOpenSlotSheet,
  onRemoveFilled,
  onRemoveMeal,
  onRestoreMeal,
  onRetry,
  requestedSlot,
  search,
  today = Temporal.Now.plainDateISO(),
  weekStart,
}: PlanningScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const [toast, setToast] = useState<PlanningToast>()

  /** Read-only offline: the controls stay visible and explain why they do nothing. */
  const unlessOffline = (action: () => void) => {
    if (offlineSince === undefined) {
      action()
    } else {
      setToast({ kind: 'offline' })
    }
  }

  const { mealSheet, slotSheet } = usePlanningSheets({ guard: unlessOffline, onOpenRequestedSlot, onOpenSlotSheet, requestedSlot })

  if (hasError) {
    return (
      <View style={styles.errorScreen(insets.top)} testID={testID}>
        <Header title={t`Planning`} />
        {
          onChangeWeek !== undefined && weekStart !== undefined && (
            <View style={styles.week}>
              <WeekNavigator onChange={onChangeWeek} weekStart={weekStart} />
            </View>
          )
        }
        <View style={styles.error}>
          <ErrorState
            message={t`Vérifiez votre connexion, puis réessayez.`}
            onRetry={onRetry}
            title={t`Impossible de charger le planning`}
          />
        </View>
      </View>
    )
  }

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} header={{ title: t`Planning` }} topInset={insets.top}>
        <PlanningContent
          isFilling={isFilling}
          isLoading={isLoading}
          meals={meals}
          offlineSince={offlineSince}
          onChangeWeek={onChangeWeek}
          onFillSlots={
            onFillSlots && ((slots) => {
              unlessOffline(() => {
                onFillSlots(slots, (filled) => {
                  setToast({ filled, kind: 'filled' })
                })
              })
            })
          }
          onOpenMeal={mealSheet.open}
          onOpenSlot={slotSheet.open}
          today={today}
          weekStart={weekStart}
        />
      </ScreenLayout>
      <PlanningOverlays
        filtersSheet={filtersSheet}
        isMealSheetVisible={mealSheet.visible}
        isSlotSheetVisible={slotSheet.visible}
        meal={
          meals.find(({ id }) => {
            return id === mealSheet.content?.id
          }) ?? mealSheet.content
        }
        onAddMeal={onAddMeal}
        onChangeMeal={onChangeMeal}
        onDismissMealSheet={mealSheet.close}
        onDismissSlotSheet={slotSheet.close}
        onDismissToast={
          () => {
            if (changeError === undefined) {
              setToast(undefined)
            } else {
              onDismissError?.()
            }
          }
        }
        onOpenRecipe={onOpenRecipe}
        onRemoveFilled={onRemoveFilled}
        onRemoveMeal={
          (meal) => {
            mealSheet.close()
            onRemoveMeal?.(meal.id)
            setToast({ kind: 'removed', meal })
          }
        }
        onRestoreMeal={onRestoreMeal}
        search={search}
        slot={slotSheet.content}
        toast={changeError === undefined ? toast : { kind: 'error', message: changeError }}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    error: {
      flex: 1,
      justifyContent: 'center',
    },
    screen: {
      flex: 1,
    },
    week: {
      padding: spacing['4'],
    },
    errorScreen: (topInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingTop: topInset,
      }
    },
  }
})

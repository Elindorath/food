import { BottomSheet, spacing, Toast } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { SearchPanel } from '@/components/search/search-panel'

import { MealSheet } from './meal-sheet'
import { formatSlot } from './planning'

import type { Except } from 'type-fest'

import type { RecipeSummary } from '@/components/recipe/recipe'
import type { SearchPanelProps } from '@/components/search/search-panel'

import type { Meal, PlannedMeal, PlannedMealChange, Slot } from './planning'

type PlanningOverlaysProps = {
  readonly isMealSheetVisible: boolean;
  readonly isSlotSheetVisible: boolean;
  readonly onDismissMealSheet: () => void;
  readonly onDismissSlotSheet: () => void;
  readonly onDismissToast: () => void;
  readonly bottomInset?: number;
  readonly meal?: PlannedMeal;
  readonly onAddMeal?: (date: Temporal.PlainDate, meal: Meal, recipe: RecipeSummary) => void;
  readonly onChangeMeal?: (id: string, change: PlannedMealChange) => void;
  readonly onOpenRecipe?: (recipeId: string) => void;
  readonly onRemoveMeal?: (meal: PlannedMeal) => void;
  readonly onRestoreMeal?: (meal: PlannedMeal) => void;

  /** Search of the sheet that fills an empty slot. */
  readonly search?: Except<SearchPanelProps, 'onRecipePress'>;
  readonly slot?: Slot;
  readonly toast?: PlanningToast;
  readonly topInset?: number;
}

type PlanningToast = { kind: 'error'; message: string; } | { kind: 'offline'; } | { kind: 'removed'; meal: PlannedMeal; }

const UNDO_DURATION = 5_000

/** The sheet that fills a slot, the sheet of a planned meal, and the Toast over the planning. */
const PlanningOverlays = ({
  bottomInset,
  isMealSheetVisible,
  isSlotSheetVisible,
  meal,
  onAddMeal,
  onChangeMeal,
  onDismissMealSheet,
  onDismissSlotSheet,
  onDismissToast,
  onOpenRecipe,
  onRemoveMeal,
  onRestoreMeal,
  search,
  slot,
  toast,
  topInset,
}: PlanningOverlaysProps) => {
  const { i18n, t } = useLingui()

  return (
    <>
      {
        toast !== undefined && (
          <View pointerEvents="box-none" style={styles.toast}>
            {
              toast.kind === 'removed' && (
                <Toast
                  action={
                    onRestoreMeal && {
                      label: t`Annuler`,
                      onPress: () => {
                        onRestoreMeal(toast.meal)
                        onDismissToast()
                      },
                    }
                  }
                  duration={UNDO_DURATION}
                  key={toast.meal.id}
                  message={t`Repas retiré du planning`}
                  onDismiss={onDismissToast}
                  testID="removed-toast"
                  variant="success"
                />
              )
            }
            {toast.kind === 'error' && <Toast key={toast.message} message={toast.message} onDismiss={onDismissToast} variant="error" />}
            {toast.kind === 'offline' && <Toast key="offline" message={t`Indisponible hors ligne`} onDismiss={onDismissToast} variant="warning" />}
          </View>
        )
      }
      <BottomSheet
        bottomInset={bottomInset}
        onDismiss={onDismissSlotSheet}
        title={slot && formatSlot(i18n, slot.date, slot.meal)}
        topInset={topInset}
        visible={isSlotSheetVisible}
      >
        <SearchPanel
          {...search}
          onRecipePress={
            (id) => {
              const recipe = search?.results?.find((result) => {
                return result.id === id
              })

              if (slot === undefined || recipe === undefined) {
                return
              }

              onDismissSlotSheet()
              onAddMeal?.(slot.date, slot.meal, recipe)
            }
          }
        />
      </BottomSheet>
      <MealSheet
        bottomInset={bottomInset}
        meal={meal}
        onChange={
          (change) => {
            if (meal !== undefined) {
              onChangeMeal?.(meal.id, change)
            }
          }
        }
        onDismiss={onDismissMealSheet}
        onOpenRecipe={onOpenRecipe}
        onRemove={
          () => {
            if (meal !== undefined) {
              onRemoveMeal?.(meal)
            }
          }
        }
        topInset={topInset}
        visible={isMealSheetVisible}
      />
    </>
  )
}

const styles = StyleSheet.create({
  toast: {
    bottom: spacing['3'],
    left: spacing['4'],
    position: 'absolute',
    right: spacing['4'],
  },
})

export { PlanningOverlays }
export type { PlanningOverlaysProps, PlanningToast }

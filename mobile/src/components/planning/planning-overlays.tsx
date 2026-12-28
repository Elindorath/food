import { BottomSheet, spacing, Toast } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FiltersPanel } from '@/components/search/filters-panel'
import { SearchPanel } from '@/components/search/search-panel'
import { useSheetInsets } from '@/hooks/use-sheet-insets'

import { MealSheet } from './meal-sheet'
import { formatSlot } from './planning'

import type { I18n } from '@lingui/core'
import type { Except } from 'type-fest'

import type { FiltersSheetState } from '@/components/search/filters-sheet'
import type { SearchPanelProps } from '@/components/search/search-panel'

import type { FilledSlots, Meal, PlannedMeal, PlannedMealChange, Slot } from './planning'

type PlanningOverlaysProps = {
  readonly isMealSheetVisible: boolean;
  readonly isSlotSheetVisible: boolean;
  readonly onDismissMealSheet: () => void;
  readonly onDismissSlotSheet: () => void;
  readonly onDismissToast: () => void;

  /** The Filtres panel: while it is open, the sheet that fills a slot shows it, with a back button. */
  readonly filtersSheet?: FiltersSheetState;
  readonly meal?: PlannedMeal;
  readonly onAddMeal?: (date: Temporal.PlainDate, meal: Meal, recipeId: string) => void;
  readonly onChangeMeal?: (id: string, change: PlannedMealChange) => void;
  readonly onOpenRecipe?: (recipeId: string) => void;
  readonly onRemoveFilled?: (mealIds: string[]) => void;
  readonly onRemoveMeal?: (meal: PlannedMeal) => void;
  readonly onRestoreMeal?: (meal: PlannedMeal) => void;

  /** Search of the sheet that fills an empty slot. */
  readonly search?: Except<SearchPanelProps, 'onRecipePress'>;
  readonly slot?: Slot;
  readonly toast?: PlanningToast;
}

type PlanningToast = { filled: FilledSlots; kind: 'filled'; } | { kind: 'error'; message: string; } | { kind: 'offline'; } | { kind: 'removed'; meal: PlannedMeal; }

const UNDO_DURATION = 5_000

type FilledToastProps = {
  readonly filled: FilledSlots;
  readonly onDismiss: () => void;
  readonly onRemove?: (mealIds: string[]) => void;
}

/** How many main courses were planned, with a way to remove them all. */
const FilledToast = ({ filled, onDismiss, onRemove }: FilledToastProps) => {
  const { i18n, t } = useLingui()
  const { mealIds } = filled
  const isFilled = mealIds.length > 0
  const undo = onRemove && {
    label: t`Annuler`,
    onPress: () => {
      onRemove(mealIds)
      onDismiss()
    },
  }

  return (
    <Toast
      action={isFilled ? undo : undefined}
      duration={UNDO_DURATION}
      key={mealIds.join(' ')}
      message={formatFilled(i18n, filled)}
      onDismiss={onDismiss}
      testID="filled-toast"
      variant={isFilled ? 'success' : 'warning'}
    />
  )
}

/** @returns e.g. « 5 plats ajoutés au planning », with the slots left empty, if any */
const formatFilled = (i18n: I18n, { mealIds, unfilledCount }: FilledSlots) => {
  if (mealIds.length === 0) {
    return i18n._(msg`Aucun autre plat ne correspond à vos préférences.`)
  }

  const added = i18n._(msg`${plural(mealIds.length, { one: '# plat ajouté au planning', other: '# plats ajoutés au planning' })}`)

  return unfilledCount === 0
    ? added
    : i18n._(msg`${added}. ${plural(unfilledCount, { one: 'Il manque des recettes pour # créneau.', other: 'Il manque des recettes pour # créneaux.' })}`)
}

/** The sheet that fills a slot, the sheet of a planned meal, and the Toast over the planning. */
const PlanningOverlays = ({
  filtersSheet,
  isMealSheetVisible,
  isSlotSheetVisible,
  meal,
  onAddMeal,
  onChangeMeal,
  onDismissMealSheet,
  onDismissSlotSheet,
  onDismissToast,
  onOpenRecipe,
  onRemoveFilled,
  onRemoveMeal,
  onRestoreMeal,
  search,
  slot,
  toast,
}: PlanningOverlaysProps) => {
  const { i18n, t } = useLingui()
  const insets = useSheetInsets()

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
            {toast.kind === 'filled' && <FilledToast filled={toast.filled} onDismiss={onDismissToast} onRemove={onRemoveFilled} />}
            {toast.kind === 'error' && <Toast key={toast.message} message={toast.message} onDismiss={onDismissToast} variant="error" />}
            {toast.kind === 'offline' && <Toast key="offline" message={t`Indisponible hors ligne`} onDismiss={onDismissToast} variant="warning" />}
          </View>
        )
      }
      <BottomSheet
        actions={filtersSheet?.actions}
        bottomInset={insets.bottom}
        onBack={filtersSheet?.onDismiss}
        onDismiss={onDismissSlotSheet}
        showActionsDivider={filtersSheet !== undefined}
        showClose={filtersSheet === undefined}
        title={filtersSheet === undefined ? (slot && formatSlot(i18n, slot.date, slot.meal)) : t`Filtres`}
        topInset={insets.top}
        visible={isSlotSheetVisible}
        // Its search shows the home, suggestions and results in turn: the sheet keeps one height.
        fill
      >
        {filtersSheet !== undefined && <FiltersPanel {...filtersSheet.panel} />}
        {
          filtersSheet === undefined && (
            <SearchPanel
              {...search}
              onRecipePress={
                (id) => {
                  if (slot === undefined) {
                    return
                  }

                  onDismissSlotSheet()
                  onAddMeal?.(slot.date, slot.meal, id)
                }
              }
            />
          )
        }
      </BottomSheet>
      <MealSheet
        bottomInset={insets.bottom}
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
        topInset={insets.top}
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

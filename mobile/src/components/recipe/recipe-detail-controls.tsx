import { IconButton, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FloatingToast } from '../floating-toast'
import type { ScreenToast } from '../floating-toast'
import { AddToPlanningSheet } from '../planning/add-to-planning-sheet'
import type { Slot } from '../planning/planning'

import { CookingOverlays } from './cooking-overlays'
import { RecipeActions } from './recipe-actions'
import { RecipeDetailFooter } from './recipe-detail-footer'

import type { UsedIngredient } from './finished-recipe'

export type RecipeDetailControlsProps = {
  readonly checkedStepCount: number;
  readonly isCooking: boolean;
  readonly stepCount: number;
  readonly bottomInset?: number;

  /** « Terminer » waits, e.g. while the stock is read. */
  readonly isFinishing?: boolean;
  readonly onBack?: () => void;

  /** Called once the deletion is confirmed. */
  readonly onDelete?: () => void;
  readonly onDismissToast?: () => void;
  readonly onEdit?: () => void;

  /** Leaves cooking; asks first when steps are checked. */
  readonly onExitCooking?: () => void;
  readonly onFinish?: () => void;

  /** Closes « Recette terminée » without finishing. */
  readonly onFinishDismiss?: () => void;

  /** Called once a day, a meal and the servings are chosen. */
  readonly onPlan?: (slot: Slot, servings: number) => void;

  /** Unchecks every step, once confirmed. */
  readonly onRestart?: () => void;

  /** Starts cooking, or resumes it. */
  readonly onStartCooking?: () => void;

  /** « Valider » of « Recette terminée » calls it with the checked ingredients, « Ignorer » with none. */
  readonly onUpdateStock?: (ingredients: UsedIngredient[]) => void;
  readonly servings?: number;
  readonly toast?: ScreenToast;
  readonly topInset?: number;

  /** The ingredients « Recette terminée » shows; it is open while there are some. */
  readonly usedIngredients?: UsedIngredient[];
}

/** The back and actions buttons over the photo, the footer, and the sheets and dialogs they open. */
export const RecipeDetailControls = ({
  bottomInset = 0,
  checkedStepCount,
  isCooking,
  isFinishing,
  onBack,
  onDelete,
  onDismissToast,
  onEdit,
  onExitCooking,
  onFinish,
  onFinishDismiss,
  onPlan,
  onRestart,
  onStartCooking,
  onUpdateStock,
  servings = DEFAULT_SERVINGS,
  stepCount,
  toast,
  topInset = 0,
  usedIngredients = NO_INGREDIENTS,
}: RecipeDetailControlsProps) => {
  const { t } = useLingui()
  const [areActionsVisible, setAreActionsVisible] = useState(false)
  const [isPlanningVisible, setIsPlanningVisible] = useState(false)
  const [dialog, setDialog] = useState<'exit' | 'restart'>()
  const handleBack = isCooking ? onExitCooking : onBack
  const hasActions = !isCooking && (onEdit !== undefined || onDelete !== undefined)

  const closeDialog = () => {
    setDialog(undefined)
  }

  return (
    <>
      <View style={styles.topActions(topInset)}>
        {
          handleBack !== undefined && (
            <IconButton
              accessibilityLabel={t`Retour`}
              icon="arrowLeft"
              onPress={
                (isCooking && checkedStepCount > 0)
                  ? () => {
                      setDialog('exit')
                    }
                  : handleBack
              }
              variant="frost"
            />
          )
        }
        {
          hasActions && (
            <View style={styles.more}>
              <IconButton
                accessibilityLabel={t`Actions sur la recette`}
                icon="ellipsis"
                onPress={
                  () => {
                    setAreActionsVisible(true)
                  }
                }
                variant="frost"
              />
            </View>
          )
        }
      </View>
      {
        toast !== undefined && (
          // Without height: the Toast floats just above the footer.
          <View>
            <FloatingToast onDismiss={onDismissToast} toast={toast} />
          </View>
        )
      }
      <RecipeDetailFooter
        bottomInset={bottomInset}
        checkedStepCount={checkedStepCount}
        isCooking={isCooking}
        isFinishing={isFinishing}
        onFinish={onFinish}
        onPlan={
          onPlan && (() => {
            setIsPlanningVisible(true)
          })
        }
        onRestart={
          () => {
            setDialog('restart')
          }
        }
        onStartCooking={onStartCooking}
        stepCount={stepCount}
      />
      {
        onPlan !== undefined && (
          <AddToPlanningSheet
            bottomInset={bottomInset}
            onAdd={onPlan}
            onDismiss={
              () => {
                setIsPlanningVisible(false)
              }
            }
            servings={servings}
            today={Temporal.Now.plainDateISO()}
            topInset={topInset}
            visible={isPlanningVisible}
          />
        )
      }
      <RecipeActions
        bottomInset={bottomInset}
        onDelete={onDelete}
        onDismiss={
          () => {
            setAreActionsVisible(false)
          }
        }
        onEdit={onEdit}
        topInset={topInset}
        visible={areActionsVisible}
      />
      <CookingOverlays
        bottomInset={bottomInset}
        checkedStepCount={checkedStepCount}
        dialog={dialog}
        onClose={closeDialog}
        onExitCooking={onExitCooking}
        onFinishDismiss={onFinishDismiss}
        onRestart={onRestart}
        onUpdateStock={onUpdateStock}
        servings={servings}
        stepCount={stepCount}
        topInset={topInset}
        usedIngredients={usedIngredients}
      />
    </>
  )
}

const DEFAULT_SERVINGS = 4

const NO_INGREDIENTS: UsedIngredient[] = []

// The back and actions buttons sit 6 below the status bar, 4 from the edges.
const TOP_ACTIONS_OFFSET = 6

const styles = StyleSheet.create({
  more: {
    marginLeft: 'auto',
  },
  topActions: (topInset: number) => {
    return {
      flexDirection: 'row',
      left: spacing['1'],
      pointerEvents: 'box-none',
      position: 'absolute',
      right: spacing['1'],
      top: topInset + TOP_ACTIONS_OFFSET,
    }
  },
})

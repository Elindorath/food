import { Dialog, IconButton, spacing } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { FloatingToast } from '../floating-toast'
import type { ScreenToast } from '../floating-toast'
import { AddToPlanningSheet } from '../planning/add-to-planning-sheet'
import type { Slot } from '../planning/planning'

import { RecipeActions } from './recipe-actions'
import { RecipeDetailFooter } from './recipe-detail-footer'

import type { I18n } from '@lingui/core'

export type RecipeDetailControlsProps = {
  readonly checkedStepCount: number;
  readonly isCooking: boolean;
  readonly stepCount: number;
  readonly bottomInset?: number;
  readonly onBack?: () => void;

  /** Called once the deletion is confirmed. */
  readonly onDelete?: () => void;
  readonly onDismissToast?: () => void;
  readonly onEdit?: () => void;

  /** Leaves cooking; asks first when steps are checked. */
  readonly onExitCooking?: () => void;
  readonly onFinish?: () => void;

  /** Called once a day, a meal and the servings are chosen. */
  readonly onPlan?: (slot: Slot, servings: number) => void;

  /** Unchecks every step, once confirmed. */
  readonly onRestart?: () => void;

  /** Starts cooking, or resumes it. */
  readonly onStartCooking?: () => void;
  readonly servings?: number;
  readonly toast?: ScreenToast;
  readonly topInset?: number;
}

/** The back and actions buttons over the photo, the footer, and the sheets and dialogs they open. */
export const RecipeDetailControls = ({
  bottomInset = 0,
  checkedStepCount,
  isCooking,
  onBack,
  onDelete,
  onDismissToast,
  onEdit,
  onExitCooking,
  onFinish,
  onPlan,
  onRestart,
  onStartCooking,
  servings = DEFAULT_SERVINGS,
  stepCount,
  toast,
  topInset = 0,
}: RecipeDetailControlsProps) => {
  const { i18n, t } = useLingui()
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
      <Dialog
        actions={
          [
            { label: t`Continuer`, onPress: closeDialog, variant: 'secondary' },
            { label: t`Quitter`, variant: 'primary', onPress: () => {
              closeDialog()
              onExitCooking?.()
            } },
          ]
        }
        message={formatExitMessage(i18n, checkedStepCount, stepCount)}
        onDismiss={closeDialog}
        title={t`Quitter le mode cuisine ?`}
        visible={dialog === 'exit'}
      />
      <Dialog
        actions={
          [
            { label: t`Annuler`, onPress: closeDialog, variant: 'secondary' },
            {
              label: t`Recommencer`,
              variant: 'destructive',
              onPress: () => {
                closeDialog()
                onRestart?.()
              },
            },
          ]
        }
        message={formatRestartMessage(i18n, checkedStepCount)}
        onDismiss={closeDialog}
        title={t`Recommencer la recette ?`}
        visible={dialog === 'restart'}
      />
    </>
  )
}

/** @param checked - At least 1 */
const formatExitMessage = (i18n: I18n, checked: number, total: number) => {
  return i18n._(msg`${plural(checked, {
    one: `# étape sur ${total} est cochée. Elle le restera : vous pourrez reprendre la recette plus tard.`,
    other: `# étapes sur ${total} sont cochées. Elles le resteront : vous pourrez reprendre la recette plus tard.`,
  })}`)
}

/** @param checked - At least 1 */
const formatRestartMessage = (i18n: I18n, checked: number) => {
  return i18n._(msg`${plural(checked, {
    one: 'L’étape cochée sera décochée. Cette action est définitive.',
    other: 'Les # étapes cochées seront décochées. Cette action est définitive.',
  })}`)
}

const DEFAULT_SERVINGS = 4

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

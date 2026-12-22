import { Dialog } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { FinishedRecipeSheet } from './finished-recipe-sheet'

import type { I18n } from '@lingui/core'

import type { UsedIngredient } from './finished-recipe'

type CookingOverlaysProps = {
  readonly checkedStepCount: number;

  /** The dialog shown, if any. */
  readonly dialog: 'exit' | 'restart' | undefined;
  readonly onClose: () => void;
  readonly servings: number;
  readonly stepCount: number;
  readonly usedIngredients: UsedIngredient[];
  readonly bottomInset?: number;
  readonly onExitCooking?: () => void;

  /** Closes « Recette terminée » without finishing. */
  readonly onFinishDismiss?: () => void;

  /** Unchecks every step. */
  readonly onRestart?: () => void;

  /** « Valider » of « Recette terminée » calls it with the checked ingredients, « Ignorer » with none. */
  readonly onUpdateStock?: (ingredients: UsedIngredient[]) => void;
  readonly topInset?: number;
}

/** The confirmations of cooking (leaving it with checked steps, starting the recipe over) and « Recette terminée ». */
export const CookingOverlays = ({
  bottomInset,
  checkedStepCount,
  dialog,
  onClose,
  onExitCooking,
  onFinishDismiss,
  onRestart,
  onUpdateStock,
  servings,
  stepCount,
  topInset,
  usedIngredients,
}: CookingOverlaysProps) => {
  const { i18n, t } = useLingui()

  return (
    <>
      {
        onUpdateStock !== undefined && (
          <FinishedRecipeSheet
            bottomInset={bottomInset}
            ingredients={usedIngredients}
            onDismiss={onFinishDismiss}
            onUpdateStock={onUpdateStock}
            servings={servings}
            topInset={topInset}
          />
        )
      }
      <Dialog
        actions={
          [
            { label: t`Continuer`, onPress: onClose, variant: 'secondary' },
            { label: t`Quitter`, variant: 'primary', onPress: () => {
              onClose()
              onExitCooking?.()
            } },
          ]
        }
        message={formatExitMessage(i18n, checkedStepCount, stepCount)}
        onDismiss={onClose}
        title={t`Quitter le mode cuisine ?`}
        visible={dialog === 'exit'}
      />
      <Dialog
        actions={
          [
            { label: t`Annuler`, onPress: onClose, variant: 'secondary' },
            {
              label: t`Recommencer`,
              variant: 'destructive',
              onPress: () => {
                onClose()
                onRestart?.()
              },
            },
          ]
        }
        message={formatRestartMessage(i18n, checkedStepCount)}
        onDismiss={onClose}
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


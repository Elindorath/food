import { ActionBar, Button } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'

import type { I18n } from '@lingui/core'

export type RecipeFormFooterProps = {
  readonly errorCount: number;
  readonly isSubmitting: boolean;
  readonly onShowFirstError: () => void;
  readonly onSubmit: () => void;
  readonly bottomInset?: number;

  /** Why the last submit failed, shown until the fields have errors to fix. */
  readonly submitError?: string;
}

/** The save button, with the count of fields to fix or why the last submit failed. */
export const RecipeFormFooter = ({ bottomInset, errorCount, isSubmitting, onShowFirstError, onSubmit, submitError }: RecipeFormFooterProps) => {
  const { i18n } = useLingui()

  return (
    <ActionBar
      bottomInset={bottomInset}
      message={errorCount > 0 ? formatErrorCount(i18n, errorCount) : submitError}
      onMessageAction={errorCount > 0 ? onShowFirstError : undefined}
    >
      <Button loading={isSubmitting} onPress={onSubmit} fullWidth>
        <Trans>
          {'Enregistrer'}
        </Trans>
      </Button>
    </ActionBar>
  )
}

const formatErrorCount = (i18n: I18n, count: number) => {
  return i18n._(msg`${plural(count, { one: '# champ à corriger', other: '# champs à corriger' })}`)
}

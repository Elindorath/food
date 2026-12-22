import { ActionBar, Button, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { Except } from 'type-fest'

export type RecipeDetailFooterProps = {
  readonly checkedStepCount: number;
  readonly isCooking: boolean;
  readonly stepCount: number;
  readonly bottomInset?: number;

  /** « Terminer » waits, e.g. while the stock is read. */
  readonly isFinishing?: boolean;
  readonly onFinish?: () => void;

  /** Offered before cooking starts. */
  readonly onPlan?: () => void;
  readonly onRestart?: () => void;

  /** Starts cooking, or resumes it once steps are checked. */
  readonly onStartCooking?: () => void;
}

export const RecipeDetailFooter = ({ bottomInset, ...props }: RecipeDetailFooterProps) => {
  return (
    <ActionBar bottomInset={bottomInset}>
      <Actions {...props} />
    </ActionBar>
  )
}

const Actions = ({
  checkedStepCount,
  isCooking,
  isFinishing = false,
  onFinish,
  onPlan,
  onRestart,
  onStartCooking,
  stepCount,
}: Except<RecipeDetailFooterProps, 'bottomInset'>) => {
  const { t } = useLingui()

  if (isCooking) {
    return (
      <>
        <View style={styles.fill}>
          <Text variant="bodyStrong">
            {t`${checkedStepCount} / ${stepCount} étapes`}
          </Text>
        </View>
        <Button loading={isFinishing} onPress={onFinish} variant={checkedStepCount === stepCount ? 'primary' : 'secondary'}>
          <Trans>
            {'Terminer'}
          </Trans>
        </Button>
      </>
    )
  }

  if (checkedStepCount > 0) {
    return (
      <>
        <Button onPress={onRestart} variant="ghost">
          <Trans>
            {'Recommencer'}
          </Trans>
        </Button>
        <View style={styles.fill}>
          <Button onPress={onStartCooking} fullWidth>
            {t`Reprendre · ${checkedStepCount} / ${stepCount}`}
          </Button>
        </View>
      </>
    )
  }

  return (
    <>
      {
        onPlan !== undefined && (
          <Button onPress={onPlan} variant="secondary">
            <Trans>
              {'Planifier'}
            </Trans>
          </Button>
        )
      }
      <View style={styles.fill}>
        <Button onPress={onStartCooking} fullWidth>
          <Trans>
            {'Commencer la recette'}
          </Trans>
        </Button>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
})

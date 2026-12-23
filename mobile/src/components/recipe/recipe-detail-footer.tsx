import { ActionBar, Button, Icon, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatPlannedOn } from '../planning/planning'
import type { Slot } from '../planning/planning'

import type { Except } from 'type-fest'

export type RecipeDetailFooterProps = {
  readonly checkedStepCount: number;
  readonly isCooking: boolean;
  readonly stepCount: number;
  readonly bottomInset?: number;

  /** « Terminer » waits, e.g. while the stock is read. */
  readonly isFinishing?: boolean;
  readonly onFinish?: () => void;

  /** Offered before cooking starts, as « Replanifier » once a meal is planned. */
  readonly onPlan?: () => void;
  readonly onRestart?: () => void;

  /** Starts cooking, or resumes it once steps are checked. */
  readonly onStartCooking?: () => void;

  /** The next planned meal, shown as « Prévue vendredi 13 novembre, soir ». */
  readonly planned?: Slot;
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
  planned,
  stepCount,
}: Except<RecipeDetailFooterProps, 'bottomInset'>) => {
  const { i18n, t } = useLingui()
  const { theme } = useUnistyles()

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

  const actions = (
    <>
      {
        onPlan !== undefined && (
          <Button onPress={onPlan} variant="secondary">
            {planned === undefined ? t`Planifier` : t`Replanifier`}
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

  return planned === undefined
    ? actions
    : (
        <View style={styles.planned}>
          <View style={styles.plannedLine}>
            <Icon color={theme.colors.icon.secondary} name="calendar" size="small" />
            <Text textColor="secondary" variant="bodySmall">
              {formatPlannedOn(i18n, planned)}
            </Text>
          </View>
          <View style={styles.row}>
            {actions}
          </View>
        </View>
      )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  planned: {
    flex: 1,
    gap: spacing['3'],
  },
  plannedLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2'],
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
  },
})

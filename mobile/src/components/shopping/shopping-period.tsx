import { Icon, opacity, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatWeekday } from '@/utils/formatters'

type ShoppingPeriodProps = {

  /** Last day of the planned meals the list covers. */
  readonly until: Temporal.PlainDate;

  /** Makes the period pressable, to choose its last day. */
  readonly onChangePeriod?: () => void;
}

/** The period of planned meals that the list covers. */
const ShoppingPeriod = ({ onChangePeriod, until }: ShoppingPeriodProps) => {
  const { theme } = useUnistyles()
  const { i18n } = useLingui()

  const period = (
    <>
      <Text textColor="secondary" variant="bodySmall">
        <Trans>
          {'Repas planifiés jusqu’au'}
        </Trans>
      </Text>
      <Text variant="labelStrong">
        {formatWeekday(i18n, until)}
      </Text>
    </>
  )

  if (onChangePeriod === undefined) {
    return (
      <View style={styles.period}>
        {period}
      </View>
    )
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={
        () => {
          onChangePeriod()
        }
      }
      style={
        ({ pressed }) => {
          return [styles.period, styles.pressable(pressed)]
        }
      }
    >
      {period}
      <Icon color={theme.colors.icon.default} name="chevronDown" size="small" />
    </Pressable>
  )
}

const PERIOD_HEIGHT = 44

const styles = StyleSheet.create({
  period: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing['1'],
    minHeight: PERIOD_HEIGHT,
  },
  pressable: (isPressed: boolean) => {
    return {
      opacity: isPressed ? opacity.pressed : 1,
    }
  },
})

export { ShoppingPeriod }
export type { ShoppingPeriodProps }

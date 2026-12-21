import { IconButton, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { DAYS_PER_WEEK, formatWeekRange } from './planning'

export type WeekNavigatorProps = {
  readonly onChange: (weekStart: Temporal.PlainDate) => void;
  readonly weekStart: Temporal.PlainDate;
}

/** The range of the shown week, between the buttons to the previous and next weeks. */
export const WeekNavigator = ({ onChange, weekStart }: WeekNavigatorProps) => {
  const { i18n, t } = useLingui()

  return (
    <View style={styles.week}>
      <IconButton
        accessibilityLabel={t`Semaine précédente`}
        icon="chevronLeft"
        onPress={
          () => {
            onChange(weekStart.subtract({ days: DAYS_PER_WEEK }))
          }
        }
      />
      <View style={styles.range}>
        <Text align="center" variant="labelStrong">
          {formatWeekRange(i18n, weekStart)}
        </Text>
      </View>
      <IconButton
        accessibilityLabel={t`Semaine suivante`}
        icon="chevronRight"
        /* eslint-disable @eslint-react/immutability -- Temporal dates are immutable: `add` returns a new date. */
        onPress={
          () => {
            onChange(weekStart.add({ days: DAYS_PER_WEEK }))
          }
        }
        /* eslint-enable @eslint-react/immutability */
      />
    </View>
  )
}

const styles = StyleSheet.create({
  range: {
    flex: 1,
  },
  week: {
    alignItems: 'center',
    flexDirection: 'row',
  },
})

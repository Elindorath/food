/**
 * DayCell component - One day of a date strip
 */

import { Pressable } from 'react-native'

import { Text } from '../../atoms/text/text'

import { styles } from './day-cell.styles'

import type { DayCellProps } from './day-cell.types'

export const DayCell = ({
  testID,
  accessibilityLabel,
  day,
  onPress,
  selected = false,
  weekday,
}: DayCellProps) => {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(selected, pressed)
        }
      }
      testID={testID}
    >
      <Text textColor={selected ? 'onDefault' : 'secondary'} variant="caption">
        {weekday}
      </Text>
      <Text textColor={selected ? 'onDefault' : 'primary'} variant="bodyStrong">
        {day}
      </Text>
    </Pressable>
  )
}

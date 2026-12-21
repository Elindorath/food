/**
 * Stepper component - Small integer input between a minus and a plus button
 */

import { View } from 'react-native'

import { IconButton } from '../../atoms/icon-button/icon-button'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './stepper.styles'

import type { StepperProps } from './stepper.types'

export const Stepper = ({
  testID,
  disabled = false,
  label,
  max,
  min = 0,
  onChange,
  step = 1,
  suffix,
  value,
}: StepperProps) => {
  const labels = useLabels()
  const canDecrement = !disabled && value - step >= min
  const canIncrement = !disabled && (max === undefined || value + step <= max)

  const decrement = () => {
    if (canDecrement) {
      onChange?.(value - step)
    }
  }

  const increment = () => {
    if (canIncrement) {
      onChange?.(value + step)
    }
  }

  return (
    <View style={styles.container} testID={testID}>
      {
        label !== undefined && (
          <Text variant="label">
            {label}
          </Text>
        )
      }
      {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-value -- React Native combines `text` with the range */}
      <View
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        accessibilityLabel={label}
        accessibilityRole="adjustable"
        accessibilityState={{ disabled }}
        accessibilityValue={{ max, min, now: value, text: suffix === undefined ? undefined : `${value} ${suffix}` }}
        onAccessibilityAction={
          ({ nativeEvent }) => {
            if (nativeEvent.actionName === 'increment') {
              increment()
            } else {
              decrement()
            }
          }
        }
        style={styles.row}
        accessible
      >
        <IconButton
          accessibilityLabel={labels.decrease(label)}
          disabled={!canDecrement}
          icon="minus"
          onPress={decrement}
          variant="secondary"
        />
        <View style={styles.value}>
          <Text align="center" textColor={disabled ? 'tertiary' : 'primary'}>
            {String(value)}
          </Text>
        </View>
        <IconButton
          accessibilityLabel={labels.increase(label)}
          disabled={!canIncrement}
          icon="plus"
          onPress={increment}
          variant="secondary"
        />
        {
          suffix !== undefined
          && (
            <Text textColor={disabled ? 'tertiary' : 'secondary'}>
              {suffix}
            </Text>
          )
        }
      </View>
    </View>
  )
}

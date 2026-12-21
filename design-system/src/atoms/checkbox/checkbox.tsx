/**
 * Checkbox component - 20 px box in a 44 px touch target
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { half } from '../../technical/half/half'
import { size } from '../../tokens/size/size'

import { Icon } from '../icon/icon'

import { BOX_SIZE, styles as stylesheet } from './checkbox.styles'

import type { CheckboxProps } from './checkbox.types'

// The box is the pressable (so the focus ring hugs it); hitSlop extends it to 44 px.
const HIT_SLOP = half(size.touchTarget - BOX_SIZE)

export const Checkbox = ({
  testID,
  accessibilityLabel,
  checked,
  disabled = false,
  onChange,
}: CheckboxProps) => {
  const { theme } = useUnistyles()
  const isChecked = checked !== false

  const styles = stylesheet.useVariants({ isChecked, isDisabled: disabled })

  const mark = isChecked && (
    <Icon
      color={disabled ? theme.colors.icon.tertiary : theme.colors.icon.onAccent}
      name={checked === 'mixed' ? 'minus' : 'check'}
      size="small"
    />
  )

  return (
    <View style={styles.container}>
      {
        onChange === undefined
          ? (
              <View
                accessibilityLabel={accessibilityLabel}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                style={styles.box(false)}
                testID={testID}
                accessible
              >
                {mark}
              </View>
            )
          : (
              <Pressable
                accessibilityLabel={accessibilityLabel}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled }}
                disabled={disabled}
                hitSlop={HIT_SLOP}
                onPress={
                  () => {
                    onChange(checked !== true)
                  }
                }
                style={
                  ({ pressed }) => {
                    return styles.box(pressed)
                  }
                }
                testID={testID}
              >
                {mark}
              </Pressable>
            )
      }
    </View>
  )
}

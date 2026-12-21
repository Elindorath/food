/**
 * Switch component - On / off setting applied immediately
 */

import { Pressable, View } from 'react-native'

import { half } from '../../technical/half/half'
import { size } from '../../tokens/size/size'

import { styles as stylesheet, TARGET_WIDTH, TRACK_HEIGHT, TRACK_WIDTH } from './switch.styles'

import type { SwitchProps } from './switch.types'

// The track is the pressable (so the focus ring hugs it); hitSlop extends it to 48 × 44.
const HIT_SLOP = {
  bottom: half(size.touchTarget - TRACK_HEIGHT),
  left: half(TARGET_WIDTH - TRACK_WIDTH),
  right: half(TARGET_WIDTH - TRACK_WIDTH),
  top: half(size.touchTarget - TRACK_HEIGHT),
}

export const Switch = ({
  testID,
  accessibilityLabel,
  disabled = false,
  onValueChange,
  value,
}: SwitchProps) => {
  const styles = stylesheet.useVariants({ isDisabled: disabled, isOn: value })

  return (
    <View style={styles.container}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="switch"
        accessibilityState={{ checked: value, disabled }}
        disabled={disabled}
        hitSlop={HIT_SLOP}
        onPress={
          () => {
            return onValueChange?.(!value)
          }
        }
        style={
          ({ pressed }) => {
            return styles.track(pressed)
          }
        }
        testID={testID}
      >
        <View style={styles.thumb} />
      </Pressable>
    </View>
  )
}

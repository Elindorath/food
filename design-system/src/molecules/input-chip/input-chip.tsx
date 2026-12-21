/**
 * InputChip component - Removable chip for a chosen value; pressing it removes it
 */

import { Pressable } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { half } from '../../technical/half/half'
import { useLabels } from '../../technical/labels/labels'
import { size } from '../../tokens/size/size'

import { styles as stylesheet } from './input-chip.styles'

import type { InputChipProps } from './input-chip.types'

// Extends the 32 px chip to the 44 px touch target.
const HIT_SLOP = half(size.touchTarget - size.control.sm)

export const InputChip = ({
  testID,
  accessibilityLabel,
  children,
  onRemove,
  tone = 'include',
}: InputChipProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const isExclude = tone === 'exclude'

  const styles = stylesheet.useVariants({ tone })

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? labels.removeChip(children)}
      accessibilityRole="button"
      hitSlop={{ bottom: HIT_SLOP, top: HIT_SLOP }}
      onPress={
        () => {
          onRemove?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(pressed)
        }
      }
      testID={testID}
    >
      <Text textColor={isExclude ? 'error' : 'onDefault'} variant="labelStrong">
        {children}
      </Text>
      <Icon
        color={isExclude ? theme.colors.icon.error : theme.colors.icon.onDefault}
        name="x"
        size="small"
      />
    </Pressable>
  )
}

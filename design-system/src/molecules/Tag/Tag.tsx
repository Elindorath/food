/**
 * Tag component - Pressable filter chip
 */

import { Pressable } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { half } from '../../technical/half/half'
import { size } from '../../tokens/size/size'

import { styles as stylesheet } from './tag.styles'

import type { TagProps } from './tag.types'

// Extends the 32 px chip to the 44 px touch target.
const HIT_SLOP = half(size.touchTarget - size.control.sm)

export const Tag = ({
  testID,
  children,
  onPress,
  selected = false,
}: TagProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({ selected })

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ bottom: HIT_SLOP, top: HIT_SLOP }}
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.container(pressed)
        }
      }
      testID={testID}
    >
      {selected && <Icon color={theme.colors.icon.onDefault} name="check" size="small" />}
      <Text
        textColor={selected ? 'onDefault' : 'primary'}
        variant={selected ? 'labelStrong' : 'label'}
      >
        {children}
      </Text>
    </Pressable>
  )
}

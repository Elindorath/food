/**
 * IconButton component - Icon-only pressable with a 44 × 44 touch target
 */

import { Pressable } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { FrostBackground } from '../frost-background/frost-background'
import { Icon } from '../icon/icon'

import { styles as stylesheet } from './icon-button.styles'

import type { IconButtonProps, IconButtonVariant } from './icon-button.types'

export const IconButton = ({
  testID,
  accessibilityLabel,
  disabled = false,
  icon,
  onPress,
  variant = 'ghost',
}: IconButtonProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({ isDisabled: disabled, variant })

  const glyphColorMap: { [key in IconButtonVariant]: string } = {
    frost: theme.colors.icon.onDefault,
    ghost: theme.colors.icon.default,
    primary: theme.colors.icon.onAccent,
    secondary: theme.colors.icon.default,
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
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
      {
        ({ pressed }) => {
          return (
            <>
              {
                variant === 'frost'
                && <FrostBackground color={pressed ? theme.colors.background.defaultStrong : undefined} />
              }
              <Icon
                color={disabled ? theme.colors.icon.tertiary : glyphColorMap[variant]}
                name={icon}
              />
            </>
          )
        }
      }
    </Pressable>
  )
}

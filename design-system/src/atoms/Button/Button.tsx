/**
 * Button component - Interactive button
 */

import { Pressable } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import type { TextColor } from '../../theme/types'

import { Spinner } from '../spinner/spinner'
import { Text } from '../text/text'
import type { TextVariant } from '../text/text.types'

import { styles as stylesheet } from './button.styles'

import type { ButtonProps, ButtonSize, ButtonVariant } from './button.types'

const textVariantMap: { [key in ButtonSize]: TextVariant } = {
  large: 'h5',
  medium: 'body',
  small: 'bodySmall',
}

const textColorMap: { [key in ButtonVariant]: TextColor } = {
  destructive: 'onDestructive',
  ghost: 'onDefault',
  primary: 'onAccent',
  secondary: 'onDefault',
}

export const Button = ({
  children,
  disabled = false,
  fullWidth = false,
  loading = false,
  onPress,
  size = 'medium',
  variant = 'primary',
  ...props
}: ButtonProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({
    fullWidth,
    isDisabled: disabled,
    size,
    variant,
  })

  const spinnerColorMap: { [key in ButtonVariant]: string } = {
    destructive: theme.colors.text.onDestructive,
    ghost: theme.colors.icon.onDefault,
    primary: theme.colors.icon.onAccent,
    secondary: theme.colors.icon.onDefault,
  }

  return (
    <Pressable
      {...props}
      disabled={disabled || loading}
      onPress={
        () => {
          onPress?.()
        }
      }
      role="button"
      style={
        ({ pressed }) => {
          return styles.container({ pressed })
        }
      }
    >
      {
        loading
          ? <Spinner color={spinnerColorMap[variant]} size="small" />
          : (
              <Text
                textColor={disabled ? 'tertiary' : textColorMap[variant]}
                variant={textVariantMap[size]}
              >
                {children}
              </Text>
            )
      }
    </Pressable>
  )
}

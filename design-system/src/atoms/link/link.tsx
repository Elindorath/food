/**
 * Link component - Underlined text action
 *
 * Inside a paragraph, nest a Text in text.link with an underline instead:
 * Link keeps the 44 px touch target of a standalone action.
 */

import { Pressable, Text as RNText } from 'react-native'

import { Text } from '../text/text'

import { styles as stylesheet } from './link.styles'

import type { LinkProps } from './link.types'

export const Link = ({
  testID,
  children,
  disabled = false,
  onPress,
  size = 'default',
}: LinkProps) => {
  const styles = stylesheet.useVariants({ isDisabled: disabled })

  return (
    <Pressable
      accessibilityRole="link"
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
      <Text textColor={disabled ? 'tertiary' : 'link'} variant={size === 'small' ? 'bodySmall' : 'body'}>
        <RNText style={styles.underline}>
          {children}
        </RNText>
      </Text>
    </Pressable>
  )
}

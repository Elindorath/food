/**
 * Text component - Typography component with variants
 */

import { Text as RNText } from 'react-native'

import { styles as stylesheet } from './text.styles'

import type { TextProps } from './text.types'

export const Text = ({
  align,
  children,
  textColor = 'primary',
  variant = 'body',
  ...props
}: TextProps) => {
  const styles = stylesheet.useVariants({
    align,
    variant,
  })

  return (
    <RNText style={styles.text(textColor)} {...props}>
      {children}
    </RNText>
  )
}

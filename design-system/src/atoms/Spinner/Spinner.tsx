/**
 * Spinner component - Loading indicator
 */

import { ActivityIndicator } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { styles as stylesheet } from './spinner.styles'

import type { SpinnerProps } from './spinner.types'

export const Spinner = ({
  color,
  size = 'medium',
  ...props
}: SpinnerProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({
    size,
  })

  return (
    <ActivityIndicator
      color={color ?? theme.colors.icon.active}
      size={size === 'small' ? 'small' : 'large'}
      style={styles.spinner}
      {...props}
    />
  )
}

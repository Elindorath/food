/**
 * Divider component - Separator line
 */

import { View } from 'react-native'

import { styles as stylesheet } from './divider.styles'

import type { DividerProps } from './divider.types'

export const Divider = ({
  color,
  orientation = 'horizontal',
  ...props
}: DividerProps) => {
  const styles = stylesheet.useVariants({ orientation })

  return <View style={styles.container(color)} {...props} />
}

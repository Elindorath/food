/**
 * Badge component - Small label component
 */

import { View } from 'react-native'

import { Text } from '../text/text'

import { styles as stylesheet } from './badge.styles'

import type { BadgeProps } from './badge.types'

export const Badge = ({
  children,
  size = 'medium',
  variant,
}: BadgeProps) => {
  const styles = stylesheet.useVariants({ color: variant, size })

  return (
    <View style={styles.container}>
      <Text variant="label">
        {children}
      </Text>
    </View>
  )
}

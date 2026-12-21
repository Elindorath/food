/**
 * TabBar component - Bottom navigation between 3 to 5 destinations
 */

import { View } from 'react-native'

import { styles } from './tab-bar.styles'

import type { TabBarProps } from './tab-bar.types'

export const TabBar = ({ testID, bottomInset = 0, children }: TabBarProps) => {
  return (
    <View accessibilityRole="tablist" style={styles.container(bottomInset)} testID={testID}>
      {children}
    </View>
  )
}

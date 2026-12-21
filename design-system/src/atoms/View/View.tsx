/**
 * View component - Base container component
 */

import { View as RNView } from 'react-native'

import { styles } from './view.styles'

import type { ViewProps } from './view.types'

export const View = ({ children, style, ...props }: ViewProps) => {
  return (
    <RNView {...props} style={[styles.default, style]}>
      {children}
    </RNView>
  )
}

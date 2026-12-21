/**
 * Card component types
 */

import type { ReactNode } from 'react'
import type { ViewProps, ViewStyle } from 'react-native'

export type CardProps = ViewProps & {
  children: ReactNode;
  style?: ViewStyle;
  testID?: string;
}

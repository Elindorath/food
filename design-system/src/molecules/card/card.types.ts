/**
 * Card component types
 */

import type { ReactNode } from 'react'
import type { ViewProps, ViewStyle } from 'react-native'
import type { Merge } from 'type-fest'

export type CardProps = Merge<ViewProps, {
  children: ReactNode;
  style?: ViewStyle;
}>

/**
 * View component types
 */

import type { ViewProps as RNViewProps } from 'react-native'

export type ViewProps = RNViewProps & {
  testID?: string;
}

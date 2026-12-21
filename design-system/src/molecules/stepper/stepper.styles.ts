/**
 * Stepper component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    gap: spacing['1'],
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2'],
  },
  value: {
    minWidth: spacing['10'],
  },
})

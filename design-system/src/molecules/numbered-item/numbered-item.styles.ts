/**
 * NumberedItem component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: spacing['3'],
  },
  content: {
    flex: 1,
    gap: spacing['1'],
  },
  number: {
    paddingTop: spacing['1'],
  },
})

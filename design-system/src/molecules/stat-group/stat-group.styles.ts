/**
 * StatGroup component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'stretch',
      backgroundColor: theme.colors.background.surface,
      borderRadius: radius.lg,
      flexDirection: 'row',
      gap: spacing['2'],
      paddingHorizontal: spacing['2'],
      paddingVertical: spacing['3'],
    },
    headline: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    stat: {
      alignItems: 'center',
      flex: 1,
    },
  }
})

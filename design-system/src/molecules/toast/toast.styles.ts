/**
 * Toast component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      borderColor: theme.colors.border.elevation,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing['3'],
      minHeight: 52,
      paddingLeft: spacing['4'],
      paddingRight: spacing['2'],
      paddingVertical: spacing['3'],
      ...elevation.lg,
      variants: {
        variant: {
          error: {
            backgroundColor: theme.colors.background.error,
          },
          info: {
            backgroundColor: theme.colors.background.info,
          },
          success: {
            backgroundColor: theme.colors.background.success,
          },
          warning: {
            backgroundColor: theme.colors.background.warning,
          },
        },
      },
    },
    message: {
      flex: 1,
    },
  }
})

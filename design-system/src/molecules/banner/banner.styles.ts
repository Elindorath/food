/**
 * Banner component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    action: {
      alignSelf: 'flex-start',
    },
    container: {
      alignItems: 'flex-start',
      borderRadius: radius.md,
      flexDirection: 'row',
      gap: spacing['3'],
      paddingLeft: spacing['4'],
      paddingRight: spacing['4'],
      paddingVertical: spacing['3'],
      variants: {
      // The close button brings its own 44 px target to the right edge.
        hasClose: {
          true: {
            paddingRight: spacing['1'],
          },
        },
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
    texts: {
      flex: 1,
      gap: spacing['1'],
    },
  }
})

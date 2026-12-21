/**
 * Badge component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignSelf: 'flex-start',
      borderRadius: radius.md,
      variants: {
        color: {
          error: {
            backgroundColor: theme.colors.background.error,
          },
          info: {
            backgroundColor: theme.colors.background.info,
          },
          primary: {
            backgroundColor: theme.colors.background.primary,
          },
          success: {
            backgroundColor: theme.colors.background.success,
          },
          warning: {
            backgroundColor: theme.colors.background.warning,
          },
        },
        size: {
          large: {
            paddingHorizontal: spacing['3'],
            paddingVertical: spacing['2'],
          },
          medium: {
            paddingHorizontal: spacing['2'],
            paddingVertical: spacing['1'],
          },
          small: {
            paddingHorizontal: spacing['1'],
            paddingVertical: spacing['1'],
          },
        },
      },
    },
  }
})

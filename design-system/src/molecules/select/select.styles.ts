/**
 * Select component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      gap: spacing['1'],
    },
    field: {
      _web: {
        '_focus-visible': {
          outlineColor: theme.colors.border.active,
          outlineOffset: 2,
          outlineStyle: 'solid',
          outlineWidth: 2,
        },
        'cursor': 'pointer',
      },
      alignItems: 'center',
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.default,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing['2'],
      minHeight: size.control.md,
      paddingHorizontal: spacing['3'],
      paddingVertical: spacing['2'],
      variants: {
        state: {
          disabled: {
            _web: {
              cursor: 'default',
            },
            backgroundColor: theme.colors.background.surface,
          },
          error: {
            borderColor: theme.colors.border.error,
          },
          open: {
            borderColor: theme.colors.border.active,
          },
        },
      },
    },
    value: {
      flex: 1,
    },
  }
})

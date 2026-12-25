/**
 * TokenField component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'
import { typography } from '../../tokens/typography/typography'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      gap: spacing['1'],
    },
    entry: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['2'],
    },
    field: {
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.default,
      borderRadius: radius.md,
      borderWidth: 1,
      gap: spacing['2'],
      justifyContent: 'center',
      minHeight: size.control.md,
      paddingHorizontal: spacing['3'],
      paddingVertical: spacing['2'],
      variants: {
        state: {
          disabled: {
            backgroundColor: theme.colors.background.surface,
          },
          focused: {
            borderColor: theme.colors.border.active,
          },
        },
      },
    },
    input: {
      _web: {
        outlineStyle: 'none',
      },
      color: theme.colors.text.primary,
      flex: 1,
      fontFamily: typography.body.fontFamily,
      fontSize: typography.body.fontSize,
      padding: 0,
      variants: {
        state: {
          disabled: {
            color: theme.colors.text.tertiary,
          },
          focused: {},
        },
      },
    },
    list: {
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.subtle,
      borderRadius: radius.md,
      borderWidth: 1,
      paddingVertical: spacing['1'],
      ...elevation.md,
    },
    tokens: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing['2'],
    },
  }
})

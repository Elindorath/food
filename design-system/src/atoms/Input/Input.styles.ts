/**
 * Input component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'
import { typography } from '../../tokens/typography/typography'

const MULTILINE_HEIGHT = 96
const BORDER_WIDTH = 1

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      gap: spacing['1'],
    },
    field: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.default,
      borderRadius: radius.md,
      borderWidth: BORDER_WIDTH,
      flexDirection: 'row',
      gap: spacing['2'],
      minHeight: size.control.md,
      paddingHorizontal: spacing['3'],
      paddingVertical: spacing['2'],
      variants: {
        multiline: {
          false: {},
          true: {
            alignItems: 'flex-start',
            minHeight: MULTILINE_HEIGHT,
          },
        },
        state: {
          disabled: {
            backgroundColor: theme.colors.background.surface,
          },
          error: {
            borderColor: theme.colors.border.error,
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
      textAlignVertical: 'top',
      variants: {
        multiline: {
          false: {},
          true: {
            lineHeight: typography.body.lineHeight,
            minHeight: MULTILINE_HEIGHT - spacing['2'] - spacing['2'] - BORDER_WIDTH - BORDER_WIDTH,
          },
        },
        state: {
          disabled: {
            color: theme.colors.text.tertiary,
          },
          error: {},
          focused: {},
        },
      },
    },
  }
})

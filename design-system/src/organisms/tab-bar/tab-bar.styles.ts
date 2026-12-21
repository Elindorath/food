/**
 * TabBar component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

const INDICATOR_PADDING_TOP = 6

export const styles = StyleSheet.create((theme) => {
  return {
    indicator: {
      alignItems: 'center',
      borderRadius: radius.md,
      gap: 2,
      paddingBottom: spacing['1'],
      paddingHorizontal: spacing['1'],
      paddingTop: INDICATOR_PADDING_TOP,
      variants: {
        active: {
          false: {},
          true: {
            backgroundColor: theme.colors.background.primary,
          },
        },
      },
    },
    container: (bottomInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        borderTopColor: theme.colors.border.subtle,
        borderTopWidth: 1,
        flexDirection: 'row',
        paddingBottom: spacing['1'] + bottomInset,
        paddingHorizontal: spacing['2'],
        paddingTop: spacing['1'],
      }
    },
    item: (isPressed: boolean) => {
      return {
        _web: {
          '_focus-visible': {
            outlineColor: theme.colors.border.active,
            outlineOffset: 0,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
          'cursor': 'pointer',
        },
        borderRadius: radius.md,
        flex: 1,
        opacity: isPressed ? opacity.pressed : 1,
        padding: spacing['1'],
      }
    },
  }
})

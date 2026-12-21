/**
 * Autocomplete component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'
import { typography } from '../../tokens/typography/typography'

// The focus ring stays inside the list.
const focusRing = (color: string) => {
  return {
    '_focus-visible': {
      outlineColor: color,
      outlineOffset: -2,
      outlineStyle: 'solid',
      outlineWidth: 2,
    },
    'cursor': 'pointer',
  } as const
}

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
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing['2'],
      minHeight: size.control.md,
      paddingHorizontal: spacing['3'],
      paddingVertical: spacing['2'],
      variants: {
        isSearching: {
          true: {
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
    },
    list: {
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.subtle,
      borderRadius: radius.md,
      borderWidth: 1,
      paddingVertical: spacing['1'],
      ...elevation.md,
    },
    create: (isPressed: boolean) => {
      return {
        _web: focusRing(theme.colors.border.active),
        alignItems: 'center',
        flexDirection: 'row',
        gap: spacing['2'],
        minHeight: size.touchTarget,
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: spacing['3'],
      }
    },
    option: (isPressed: boolean) => {
      return {
        _web: focusRing(theme.colors.border.active),
        justifyContent: 'center',
        minHeight: size.touchTarget,
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: spacing['3'],
        paddingVertical: spacing['2'],
      }
    },
  }
})

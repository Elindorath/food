/**
 * InputChip component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: (isPressed: boolean) => {
      return {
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
        alignSelf: 'flex-start',
        borderRadius: radius.full,
        borderWidth: 1,
        flexDirection: 'row',
        gap: spacing['1'],
        minHeight: size.control.sm,
        opacity: isPressed ? opacity.pressed : 1,
        paddingLeft: spacing['3'],
        paddingRight: spacing['2'],
        paddingVertical: spacing['1'],
        variants: {
          tone: {
            exclude: {
              backgroundColor: theme.colors.background.errorWeak,
              borderColor: theme.colors.border.error,
            },
            include: {
              backgroundColor: theme.colors.background.primary,
              borderColor: theme.colors.border.active,
            },
          },
        },
      }
    },
  }
})

/**
 * ListItem component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    caption: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['3'],
      minHeight: size.touchTarget,
      paddingVertical: spacing['2'],
    },
    text: {
      flex: 1,
    },
    value: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    pressable: (isPressed: boolean) => {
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
        borderRadius: radius.md,
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})

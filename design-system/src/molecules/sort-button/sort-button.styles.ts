/**
 * SortButton component styles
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
        borderRadius: radius.sm,
        flexDirection: 'row',
        gap: spacing['1'],
        minHeight: size.touchTarget,
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})

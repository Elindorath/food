/**
 * Rating component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      flexDirection: 'row',
      gap: spacing['2'],
    },
    glyphs: {
      alignItems: 'center',
      flexDirection: 'row',
      variants: {
        size: {
          large: {},
          medium: {
            gap: spacing['1'],
          },
          small: {
            gap: spacing['1'],
          },
        },
      },
    },
    cell: (isPressed: boolean) => {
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
        borderRadius: radius.full,
        height: size.touchTarget,
        justifyContent: 'center',
        opacity: isPressed ? opacity.pressed : 1,
        width: size.touchTarget,
      }
    },
  }
})

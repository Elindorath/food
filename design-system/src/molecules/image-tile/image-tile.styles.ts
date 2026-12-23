/**
 * ImageTile component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

// 179 × 112 in Figma: two tiles per row.
const DEFAULT_RATIO = '16 / 10'

export const styles = StyleSheet.create((theme) => {
  return {
    label: {
      bottom: spacing['2'],
      left: spacing['2'],
      position: 'absolute',
    },
    noPhoto: {
      ...StyleSheet.absoluteFillObject,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photo: {
      ...StyleSheet.absoluteFillObject,
    },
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
        aspectRatio: DEFAULT_RATIO,
        backgroundColor: theme.colors.background.defaultStrong,
        borderRadius: radius.lg,
        opacity: isPressed ? opacity.pressed : 1,
        overflow: 'hidden',
      }
    },
  }
})

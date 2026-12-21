/**
 * MediaCard component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

const MEDIA_HEIGHT = 200

export const styles = StyleSheet.create((theme) => {
  return {
    body: {
      gap: spacing['2'],
      padding: spacing['4'],
    },
    card: {
      ...elevation.md,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.elevation,
      borderRadius: radius.lg,
      borderWidth: 1,
    },
    // Clips the media to the card corners; kept apart from the card so the shadow is not clipped.
    clip: {
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing['2'],
    },
    media: {
      height: MEDIA_HEIGHT,
    },
    meta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing['2'],
      paddingBottom: spacing['1'],
    },
    texts: {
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
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})

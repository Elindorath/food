/**
 * SelectableItem component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

// Centers a single line of body text on the 44 px checkbox target.
const CONTENT_PADDING = 10

export const styles = StyleSheet.create((theme) => {
  return {
    caption: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    content: {
      flex: 1,
      gap: spacing['1'],
      paddingVertical: CONTENT_PADDING,
    },
    row: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['2'],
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
        borderRadius: radius.md,
        minHeight: size.touchTarget,
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})

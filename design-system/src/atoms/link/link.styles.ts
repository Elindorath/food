/**
 * Link component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    underline: {
      textDecorationLine: 'underline',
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
        alignSelf: 'flex-start',
        borderRadius: radius.sm,
        justifyContent: 'center',
        minHeight: size.touchTarget,
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: spacing['1'],
        variants: {
          isDisabled: {
            true: {
              _web: {
                cursor: 'default',
              },
            },
          },
        },
      }
    },
  }
})

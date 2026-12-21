/**
 * Checkbox component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'

const BOX_SIZE = 20

const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      height: size.touchTarget,
      justifyContent: 'center',
      width: size.touchTarget,
    },
    box: (isPressed: boolean) => {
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
        borderRadius: radius.sm,
        borderWidth: 2,
        compoundVariants: [
          {
            isChecked: true,
            isDisabled: true,
            styles: {
              backgroundColor: theme.colors.background.defaultStrong,
              borderColor: theme.colors.background.defaultStrong,
            },
          },
          {
            isChecked: false,
            isDisabled: true,
            styles: {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.subtle,
            },
          },
        ],
        height: BOX_SIZE,
        justifyContent: 'center',
        opacity: isPressed ? opacity.pressed : 1,
        variants: {
          isChecked: {
            false: {
              backgroundColor: theme.colors.background.default,
              borderColor: theme.colors.border.default,
            },
            true: {
              backgroundColor: theme.colors.border.active,
              borderColor: theme.colors.border.active,
            },
          },
          isDisabled: {
            true: {
              _web: {
                cursor: 'default',
              },
            },
          },
        },
        width: BOX_SIZE,
      }
    },
  }
})

export { BOX_SIZE, styles }

/**
 * IconButton component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'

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
        borderColor: 'transparent',
        borderRadius: radius.full,
        borderWidth: 1,
        compoundVariants: [
          {
            isDisabled: true,
            styles: {
              backgroundColor: theme.colors.background.default,
            },
            variant: 'primary',
          },
        ],
        height: size.touchTarget,
        justifyContent: 'center',
        overflow: 'hidden',
        variants: {
          isDisabled: {
            true: {
              _web: {
                cursor: 'default',
              },
            },
          },
          variant: {
            // The fill is drawn by FrostBackground, over the blur.
            frost: {},
            ghost: {
              backgroundColor: isPressed ? theme.colors.background.defaultStrong : 'transparent',
            },
            primary: {
              backgroundColor: isPressed ? theme.colors.background.accentStrong : theme.colors.background.accent,
            },
            secondary: {
              backgroundColor: isPressed ? theme.colors.background.defaultStrong : theme.colors.background.default,
              borderColor: theme.colors.border.default,
            },
          },
        },
        width: size.touchTarget,
      }
    },
  }
})

/**
 * Switch component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { half } from '../../technical/half/half'
import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'

const TARGET_WIDTH = 48
const TRACK_WIDTH = 40
const TRACK_HEIGHT = 24

const THUMB_SIZE = 20

const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      height: size.touchTarget,
      justifyContent: 'center',
      width: TARGET_WIDTH,
    },
    thumb: {
      backgroundColor: theme.colors.background.default,
      borderRadius: radius.full,
      height: THUMB_SIZE,
      variants: {
        isDisabled: {
          true: {
            backgroundColor: theme.colors.background.surface,
          },
        },
      },
      width: THUMB_SIZE,
    },
    track: (isPressed: boolean) => {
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
        flexDirection: 'row',
        height: TRACK_HEIGHT,
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: half(TRACK_HEIGHT - THUMB_SIZE),
        variants: {
          isDisabled: {
            true: {
              _web: {
                cursor: 'default',
              },
              backgroundColor: theme.colors.background.defaultStrong,
            },
          },
          isOn: {
            false: {
              backgroundColor: theme.colors.border.default,
              justifyContent: 'flex-start',
            },
            true: {
              backgroundColor: theme.colors.border.active,
              justifyContent: 'flex-end',
            },
          },
        },
        width: TRACK_WIDTH,
      }
    },
  }
})

export { styles, TARGET_WIDTH, TRACK_HEIGHT, TRACK_WIDTH }

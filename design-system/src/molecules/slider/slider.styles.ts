/**
 * Slider component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { half } from '../../technical/half/half'
import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

const THUMB_SIZE = 24

const RAIL_HEIGHT = 4
const RAIL_TOP = half(size.touchTarget - RAIL_HEIGHT)
const THUMB_INSET = half(size.touchTarget - THUMB_SIZE)
const FOCUS_RING_OFFSET = 2

const styles = StyleSheet.create((theme) => {
  return {
    container: {
      gap: spacing['1'],
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    rail: {
      backgroundColor: theme.colors.border.subtle,
      borderRadius: radius.full,
      height: RAIL_HEIGHT,
      left: 0,
      position: 'absolute',
      right: 0,
      top: RAIL_TOP,
    },
    scale: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    thumb: {
      backgroundColor: theme.colors.background.default,
      borderRadius: radius.full,
      borderWidth: 2,
      height: THUMB_SIZE,
      variants: {
        isDisabled: {
          false: {
            borderColor: theme.colors.border.active,
            ...elevation.sm,
          },
          true: {
            borderColor: theme.colors.border.default,
          },
        },
      },
      width: THUMB_SIZE,
    },
    track: {
      height: size.touchTarget,
    },
    bar: (left: number, width: number) => {
      return {
        borderRadius: radius.full,
        height: RAIL_HEIGHT,
        left,
        position: 'absolute',
        top: RAIL_TOP,
        variants: {
          isDisabled: {
            false: {
              backgroundColor: theme.colors.border.active,
            },
            true: {
              backgroundColor: theme.colors.border.default,
            },
          },
        },
        width,
      }
    },
    // 44 px touch area centred on the 24 px thumb; the focus ring hugs the thumb.
    thumbTarget: (offset: number) => {
      return {
        _web: {
          '_focus-visible': {
            outlineColor: theme.colors.border.active,
            outlineOffset: FOCUS_RING_OFFSET - THUMB_INSET,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
          'cursor': 'grab',
        },
        alignItems: 'center',
        borderRadius: radius.full,
        height: size.touchTarget,
        justifyContent: 'center',
        left: offset - THUMB_INSET,
        position: 'absolute',
        top: 0,
        variants: {
          isDisabled: {
            true: {
              _web: {
                cursor: 'default',
              },
            },
          },
        },
        width: size.touchTarget,
      }
    },
  }
})

export { styles, THUMB_SIZE }

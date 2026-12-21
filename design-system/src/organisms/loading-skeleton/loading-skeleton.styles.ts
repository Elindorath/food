import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'

const DEFAULT_CIRCLE_SIZE = 40
const DEFAULT_CARD_HEIGHT = 200
const DEFAULT_RECT_HEIGHT = 100
const DEFAULT_TEXT_HEIGHT = 16

export const styles = StyleSheet.create((theme) => {
  return {
    container: (width?: number, height?: number) => {
      const size = width ?? height ?? DEFAULT_CIRCLE_SIZE

      return {
        backgroundColor: theme.colors.background.defaultStrong,
        borderRadius: radius.sm,
        variants: {
          type: {
            card: {
              borderRadius: radius.lg,
              height: height ?? DEFAULT_CARD_HEIGHT,
              width: width ?? '100%',
            },
            circle: {
              borderRadius: radius.full,
              height: size,
              width: size,
            },
            rect: {
              height: height ?? DEFAULT_RECT_HEIGHT,
              width: width ?? '100%',
            },
            text: {
              height: height ?? DEFAULT_TEXT_HEIGHT,
              width: width ?? '100%',
            },
          },
        },
      }
    },
  }
})

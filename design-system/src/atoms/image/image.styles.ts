/**
 * Image component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.defaultStrong,
      justifyContent: 'center',
      overflow: 'hidden',
      variants: {
        ratio: {
          '1:1': {
            aspectRatio: 1,
          },
          '4:3': {
            aspectRatio: '4 / 3',
          },
          '16:9': {
            aspectRatio: '16 / 9',
          },
          'fill': {
            height: '100%',
          },
        },
        rounded: {
          true: {
            borderRadius: radius.md,
          },
        },
      },
      width: '100%',
    },
    image: {
      bottom: 0,
      left: 0,
      position: 'absolute',
      right: 0,
      top: 0,
    },
  }
})

/**
 * Avatar component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.defaultStrong,
      borderRadius: radius.full,
      justifyContent: 'center',
      overflow: 'hidden',
      variants: {
        content: {
          icon: {},
          image: {},
          initials: {
            backgroundColor: theme.colors.background.primary,
          },
        },
        size: {
          large: {
            height: 64,
            width: 64,
          },
          medium: {
            height: 40,
            width: 40,
          },
          small: {
            height: 32,
            width: 32,
          },
        },
      },
    },
    image: {
      height: '100%',
      width: '100%',
    },
  }
})

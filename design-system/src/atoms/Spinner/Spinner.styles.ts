import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create({
  spinner: {
    variants: {
      size: {
        large: {
          height: 48,
          width: 48,
        },
        medium: {
          height: 32,
          width: 32,
        },
        small: {
          height: 20,
          width: 20,
        },
      },
    },
  },
})

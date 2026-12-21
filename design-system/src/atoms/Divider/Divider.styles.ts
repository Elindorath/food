import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => {
  return {
    container: (color: string = theme.colors.border.subtle) => {
      return {
        backgroundColor: color,
        variants: {
          orientation: {
            horizontal: {
              height: 1,
              width: '100%',
            },
            vertical: {
              height: '100%',
              width: 1,
            },
          },
        },
      }
    },
  }
})

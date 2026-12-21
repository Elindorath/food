import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    content: {
      paddingBottom: spacing['8'],
      variants: {
        edgeToEdge: {
          false: {
            gap: spacing['6'],
            paddingHorizontal: spacing['4'],
            paddingTop: spacing['4'],
          },
          true: {},
        },
      },
    },
    footer: {
      paddingBottom: spacing['4'],
      paddingHorizontal: spacing['4'],
    },
    scroll: {
      flex: 1,
    },
    container: (topInset: number, bottomInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingBottom: bottomInset,
        paddingTop: topInset,
      }
    },
  }
})

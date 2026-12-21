import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    body: {
      flex: 1,
      overflow: 'hidden',
      variants: {
        padded: {
          false: {},
          true: {
            gap: spacing['4'],
            padding: spacing['4'],
          },
        },
      },
    },
    filters: {
      flexGrow: 0,
    },
    filtersContent: {
      gap: spacing['2'],
      paddingHorizontal: spacing['4'],
      paddingVertical: spacing['2'],
    },
    search: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
      paddingHorizontal: spacing['4'],
      paddingVertical: spacing['3'],
    },
    searchBar: {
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

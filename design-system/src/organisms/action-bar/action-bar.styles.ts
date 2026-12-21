/**
 * ActionBar component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    content: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['3'],
      padding: spacing['4'],
    },
    message: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['2'],
      paddingHorizontal: spacing['4'],
      paddingTop: spacing['3'],
    },
    messageText: {
      flex: 1,
    },
    container: (bottomInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        paddingBottom: bottomInset,
      }
    },
  }
})

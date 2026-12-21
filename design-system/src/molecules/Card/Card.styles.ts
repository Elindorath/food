import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    card: {
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.elevation,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing['2'],
      padding: spacing['4'],
    },
  }
})

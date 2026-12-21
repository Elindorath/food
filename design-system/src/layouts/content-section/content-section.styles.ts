import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  container: {
    gap: spacing['4'],
    variants: {
      inset: {
        false: {},
        true: {
          paddingHorizontal: spacing['4'],
        },
      },
    },
  },
  content: {
    gap: spacing['4'],
  },
  header: {
    gap: spacing['2'],
  },
})

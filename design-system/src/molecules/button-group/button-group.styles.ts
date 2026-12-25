import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  button: {
    // Starts from the width of the label, so that a long word is never cut; the buttons stack when they don't fit.
    flexBasis: 'auto',
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 100,
  },
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
    variants: {
      fullWidth: {
        false: {
          width: 'auto',
        },
        true: {
          width: '100%',
        },
      },
    },
  },
})

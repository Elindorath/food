import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  button: {
    flex: 1,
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

import { StyleSheet } from 'react-native-unistyles'

import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing['4'],
    justifyContent: 'center',
    padding: spacing['8'],
  },
  retry: {
    alignItems: 'center',
    minWidth: 200,
    paddingTop: spacing['2'],
  },
  texts: {
    alignItems: 'center',
    gap: spacing['2'],
  },
})

import { StyleSheet } from 'react-native-unistyles'

import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.default,
      flexDirection: 'row',
      minHeight: size.header,
      padding: spacing['1'],
    },
    leftActions: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      minWidth: size.touchTarget,
    },
    rightActions: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      minWidth: size.touchTarget,
    },
    // Both sides share the width the title leaves, which keeps it centered.
    title: {
      flexShrink: 1,
    },
  }
})

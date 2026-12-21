import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    action: {
      variants: {
        size: {
          inline: {},
          page: {
            alignItems: 'center',
            minWidth: 200,
            paddingTop: spacing['2'],
          },
        },
      },
    },
    container: {
      variants: {
        size: {
          inline: {
            alignItems: 'flex-start',
            backgroundColor: theme.colors.background.surface,
            borderRadius: radius.lg,
            flexDirection: 'row',
            gap: spacing['3'],
            padding: spacing['4'],
          },
          page: {
            alignItems: 'center',
            gap: spacing['4'],
            justifyContent: 'center',
            padding: spacing['8'],
          },
        },
      },
    },
    text: {
      variants: {
        size: {
          inline: {
            gap: spacing['1'],
          },
          page: {
            alignItems: 'center',
            gap: spacing['2'],
          },
        },
      },
    },
    texts: {
      variants: {
        size: {
          inline: {
            alignItems: 'flex-start',
            flex: 1,
            gap: spacing['1'],
          },
          page: {
            alignItems: 'center',
            gap: spacing['4'],
          },
        },
      },
    },
  }
})

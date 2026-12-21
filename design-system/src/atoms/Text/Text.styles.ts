import { StyleSheet } from 'react-native-unistyles'

import type { TextColor } from '../../theme/types'
import { typography } from '../../tokens/typography/typography'

export const styles = StyleSheet.create((theme) => {
  return {
    text: (textColor: TextColor) => {
      return {
        color: theme.colors.text[textColor],
        variants: {
          align: {
            center: { textAlign: 'center' },
            left: { textAlign: 'left' },
            right: { textAlign: 'right' },
          },
          variant: {
            body: typography.body,
            bodySmall: typography.bodySmall,
            bodyStrong: typography.bodyStrong,
            caption: typography.caption,
            captionStrong: typography.captionStrong,
            h1: typography.h1,
            h2: typography.h2,
            h3: typography.h3,
            h4: typography.h4,
            h5: typography.h5,
            h6: typography.h6,
            label: typography.label,
            labelStrong: typography.labelStrong,
          },
        },
      }
    },
  }
})

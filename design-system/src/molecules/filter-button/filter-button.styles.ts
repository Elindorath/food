/**
 * FilterButton component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

const COUNT_SIZE = 20
const COUNT_PADDING = 6

export const styles = StyleSheet.create((theme) => {
  return {
    count: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.default,
      borderRadius: radius.full,
      justifyContent: 'center',
      minHeight: COUNT_SIZE,
      minWidth: COUNT_SIZE,
      paddingHorizontal: COUNT_PADDING,
    },
    container: (isPressed: boolean) => {
      return {
        _web: {
          '_focus-visible': {
            outlineColor: theme.colors.border.active,
            outlineOffset: 2,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
          'cursor': 'pointer',
        },
        alignItems: 'center',
        alignSelf: 'flex-start',
        borderRadius: radius.full,
        borderWidth: 1,
        flexDirection: 'row',
        gap: spacing['1'],
        minHeight: size.control.sm,
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: spacing['3'],
        paddingVertical: spacing['1'],
        variants: {
          active: {
            false: {
              backgroundColor: theme.colors.background.default,
              borderColor: theme.colors.border.default,
            },
            true: {
              backgroundColor: theme.colors.background.primary,
              borderColor: theme.colors.border.active,
            },
          },
        },
      }
    },
  }
})

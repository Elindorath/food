/**
 * CodeInput component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

const CELL_WIDTH = 48
const CELL_HEIGHT = 56
const ACTIVE_BORDER_WIDTH = 2

export const styles = StyleSheet.create((theme) => {
  return {
    cells: {
      flexDirection: 'row',
      gap: spacing['2'],
    },
    container: {
      alignSelf: 'flex-start',
      gap: spacing['2'],
    },
    field: {
      position: 'relative',
    },
    // Transparent input over the cells: it receives taps, typing and autofill.
    input: {
      ...StyleSheet.absoluteFillObject,
      _web: {
        outlineStyle: 'none',
      },
      opacity: 0,
    },
    message: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    cell: (isActive: boolean) => {
      return {
        alignItems: 'center',
        backgroundColor: theme.colors.background.default,
        borderColor: isActive ? theme.colors.border.active : theme.colors.border.default,
        borderRadius: radius.md,
        borderWidth: isActive ? ACTIVE_BORDER_WIDTH : 1,
        height: CELL_HEIGHT,
        justifyContent: 'center',
        variants: {
          hasError: {
            true: {
              borderColor: theme.colors.border.error,
              borderWidth: 2,
            },
          },
        },
        width: CELL_WIDTH,
      }
    },
  }
})

/**
 * SegmentedControl component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: {
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.default,
      borderRadius: radius.md,
      borderWidth: 1,
      flexDirection: 'row',
      gap: spacing['1'],
      padding: spacing['1'],
    },
    segment: (isActive: boolean, isPressed: boolean) => {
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
        backgroundColor: isActive ? theme.colors.background.primary : 'transparent',
        borderColor: isActive ? theme.colors.border.active : 'transparent',
        borderRadius: radius.sm,
        borderWidth: 1,
        flex: 1,
        height: 36,
        justifyContent: 'center',
        opacity: isPressed ? opacity.pressed : 1,
        paddingHorizontal: spacing['3'],
      }
    },
  }
})

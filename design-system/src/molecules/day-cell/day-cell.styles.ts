/**
 * DayCell component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { opacity } from '../../tokens/opacity/opacity'
import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'

export const styles = StyleSheet.create((theme) => {
  return {
    container: (isSelected: boolean, isPressed: boolean) => {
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
        backgroundColor: isSelected ? theme.colors.background.primary : 'transparent',
        borderColor: isSelected ? theme.colors.border.active : theme.colors.border.default,
        borderRadius: radius.md,
        borderWidth: 1,
        height: 60,
        justifyContent: 'center',
        opacity: isPressed ? opacity.pressed : 1,
        width: size.touchTarget,
      }
    },
  }
})

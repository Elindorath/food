/**
 * Dialog component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

// 311 wide on a 375 screen.
const DIALOG_MAX_WIDTH = 311

export const styles = StyleSheet.create((theme) => {
  return {
    dialog: {
      backgroundColor: theme.colors.background.default,
      borderColor: theme.colors.border.elevation,
      borderRadius: radius.lg,
      borderWidth: 1,
      gap: spacing['4'],
      maxWidth: DIALOG_MAX_WIDTH,
      padding: spacing['6'],
      width: '100%',
      ...elevation.xl,
    },
    overlay: {
      alignItems: 'center',
      backgroundColor: theme.colors.overlay.scrim,
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: spacing['8'],
    },
    texts: {
      gap: spacing['2'],
    },
  }
})

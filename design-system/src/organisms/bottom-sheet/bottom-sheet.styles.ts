/**
 * BottomSheet component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { spacing } from '../../tokens/spacing/spacing'

const HANDLE_WIDTH = 36
const HANDLE_HEIGHT = 4

export const styles = StyleSheet.create((theme) => {
  return {
    body: {
      flexGrow: 1,
      flexShrink: 1,
    },
    handle: {
      alignSelf: 'center',
      backgroundColor: theme.colors.border.default,
      borderRadius: radius.full,
      height: HANDLE_HEIGHT,
      width: HANDLE_WIDTH,
    },
    header: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['1'],
    },
    layer: {
      inset: 0,
      position: 'absolute',
    },
    scrimButton: {
      flex: 1,
    },
    title: {
      flex: 1,
    },
    top: {
      gap: spacing['4'],
      paddingHorizontal: spacing['4'],
      paddingTop: spacing['2'],
    },
    actions: (bottomInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        bottom: 0,
        gap: spacing['4'],
        left: 0,
        paddingBottom: spacing['6'] + bottomInset,
        paddingHorizontal: spacing['4'],
        position: 'absolute',
        right: 0,
      }
    },
    content: (bottomInset: number) => {
      return {
        gap: spacing['4'],
        paddingBottom: spacing['6'] + bottomInset,
        paddingHorizontal: spacing['4'],
        paddingTop: spacing['4'],
      }
    },
    contentAboveActions: (actionsHeight: number) => {
      return {
        gap: spacing['4'],
        paddingBottom: spacing['4'] + actionsHeight,
        paddingHorizontal: spacing['4'],
        paddingTop: spacing['4'],
      }
    },
  }
})

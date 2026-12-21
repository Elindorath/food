import { StyleSheet } from 'react-native-unistyles'

const absoluteFill = {
  bottom: 0,
  left: 0,
  position: 'absolute',
  right: 0,
  top: 0,
} as const

export const styles = StyleSheet.create((theme) => {
  return {
    container: absoluteFill,
    layer: absoluteFill,
    tint: (color?: string) => {
      return {
        ...absoluteFill,
        backgroundColor: color ?? theme.colors.overlay.frost,
      }
    },
  }
})

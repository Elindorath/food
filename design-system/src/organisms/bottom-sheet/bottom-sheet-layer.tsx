/**
 * BottomSheetLayer component - Full-screen layer that keeps VoiceOver inside a BottomSheet
 */

import { useBottomSheetModal } from '@gorhom/bottom-sheet'
import { View } from 'react-native'

import { styles } from './bottom-sheet.styles'

import type { BottomSheetLayerProps } from './bottom-sheet.types'

// VoiceOver ignores the siblings of a modal view: the layer has to sit next to the screens.
export const BottomSheetLayer = ({ children }: BottomSheetLayerProps) => {
  const { dismiss } = useBottomSheetModal()

  return (
    <View
      onAccessibilityEscape={
        () => {
          dismiss()
        }
      }
      pointerEvents="box-none"
      style={styles.layer}
      accessibilityViewIsModal
    >
      {children}
    </View>
  )
}

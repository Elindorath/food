/**
 * BottomSheetScrim component - Scrim behind a BottomSheet, which closes it
 */

import { BottomSheetBackdrop } from '@gorhom/bottom-sheet'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { useLabels } from '../../technical/labels/labels'

import { styles } from './bottom-sheet.styles'

import type { BottomSheetScrimProps } from './bottom-sheet.types'

export const BottomSheetScrim = ({
  closeLabel,
  onClose,
  showClose,
  style,
  ...backdropProps
}: BottomSheetScrimProps) => {
  const labels = useLabels()
  const { theme } = useUnistyles()

  return (
    <BottomSheetBackdrop
      {...backdropProps}
      accessible={false}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={1}
      pressBehavior="close"
      // Gorhom renders this style itself, outside the Unistyles babel transform.
      style={[style, { backgroundColor: theme.colors.overlay.scrim }]}
    >
      {
        // Without a close button, VoiceOver closes the sheet from the scrim.
        !showClose && (
          <View
            accessibilityLabel={closeLabel ?? labels.close}
            accessibilityRole="button"
            onAccessibilityTap={onClose}
            style={styles.scrimButton}
            accessible
          />
        )
      }
    </BottomSheetBackdrop>
  )
}

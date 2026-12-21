/**
 * BottomSheetHeader component - Handle, back and close buttons, and title of a BottomSheet
 */

import { View } from 'react-native'

import { IconButton } from '../../atoms/icon-button/icon-button'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './bottom-sheet.styles'

import type { BottomSheetHeaderProps } from './bottom-sheet.types'

export const BottomSheetHeader = ({
  backLabel,
  closeLabel,
  onBack,
  onClose,
  showClose,
  showHandle,
  title,
}: BottomSheetHeaderProps) => {
  const labels = useLabels()
  const isShowHeader = title !== undefined || showClose || onBack !== undefined

  return (
    <View style={styles.top}>
      {showHandle && <View style={styles.handle} />}
      {
        isShowHeader && (
          <View style={styles.header}>
            {
              onBack !== undefined
              && <IconButton accessibilityLabel={backLabel ?? labels.back} icon="chevronLeft" onPress={onBack} />
            }
            <View style={styles.title}>
              {
                title !== undefined && (
                  <Text accessibilityRole="header" variant="h5">
                    {title}
                  </Text>
                )
              }
            </View>
            {
              showClose
              && <IconButton accessibilityLabel={closeLabel ?? labels.close} icon="x" onPress={onClose} />
            }
          </View>
        )
      }
    </View>
  )
}

/**
 * BottomSheetBody component - Content and actions of a BottomSheet
 */

import { View } from 'react-native'

import { Divider } from '../../atoms/divider/divider'
import { ButtonGroup } from '../../molecules/button-group/button-group'

import { styles } from './bottom-sheet.styles'

import type { BottomSheetBodyProps } from './bottom-sheet.types'

export const BottomSheetBody = ({
  actions,
  bottomInset,
  children,
  showActionsDivider,
}: BottomSheetBodyProps) => {
  return (
    <View style={styles.body(bottomInset)}>
      {
        children !== undefined && (
          <View style={styles.content}>
            {children}
          </View>
        )
      }
      {
        actions !== undefined && (
          <>
            {showActionsDivider && <Divider />}
            <ButtonGroup buttons={actions} fullWidth />
          </>
        )
      }
    </View>
  )
}

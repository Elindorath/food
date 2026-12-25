/**
 * BottomSheetBody component - Content of a BottomSheet, which scrolls behind its actions
 */

import { BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useState } from 'react'
import { View } from 'react-native'

import { Divider } from '../../atoms/divider/divider'
import { ButtonGroup } from '../../molecules/button-group/button-group'

import { styles } from './bottom-sheet.styles'

import type { BottomSheetBodyProps } from './bottom-sheet.types'

export const BottomSheetBody = ({
  testID,
  actions,
  bottomInset,
  children,
  showActionsDivider,
}: BottomSheetBodyProps) => {
  const [actionsHeight, setActionsHeight] = useState(0)

  return (
    <View style={styles.body}>
      <BottomSheetScrollView testID={testID}>
        {/* Gorhom sizes the sheet on the scrolled content: its padding makes room for the actions. */}
        <View style={actions === undefined ? styles.content(bottomInset) : styles.contentAboveActions(actionsHeight)}>
          {children}
        </View>
      </BottomSheetScrollView>
      {
        actions !== undefined && (
          <View
            onLayout={
              ({ nativeEvent }) => {
                setActionsHeight(nativeEvent.layout.height)
              }
            }
            style={styles.actions(bottomInset)}
          >
            {showActionsDivider && <Divider />}
            <ButtonGroup buttons={actions} fullWidth />
          </View>
        )
      }
    </View>
  )
}

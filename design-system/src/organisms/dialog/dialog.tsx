/**
 * Dialog component - Centred modal confirmation over a scrim
 */

import { Modal, View } from 'react-native'

import { Text } from '../../atoms/text/text'
import { ButtonGroup } from '../../molecules/button-group/button-group'

import { styles } from './dialog.styles'

import type { DialogProps } from './dialog.types'

export const Dialog = ({
  testID,
  actions,
  children,
  message,
  onDismiss,
  title,
  visible,
}: DialogProps) => {
  return (
    <Modal
      animationType="fade"
      onRequestClose={
        () => {
          onDismiss()
        }
      }
      visible={visible}
      transparent
    >
      <View style={styles.overlay}>
        <View style={styles.dialog} testID={testID} accessibilityViewIsModal>
          <View style={styles.texts}>
            <Text accessibilityRole="header" variant="h4">
              {title}
            </Text>
            {
              message !== undefined && (
                <Text textColor="secondary">
                  {message}
                </Text>
              )
            }
          </View>
          {children}
          <ButtonGroup buttons={actions} fullWidth />
        </View>
      </View>
    </Modal>
  )
}

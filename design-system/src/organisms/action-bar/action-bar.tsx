/**
 * ActionBar component - Fixed bar at the bottom of a screen holding its actions
 */

import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Button } from '../../atoms/button/button'
import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles } from './action-bar.styles'

import type { ActionBarProps } from './action-bar.types'

export const ActionBar = ({
  testID,
  bottomInset = 0,
  children,
  message,
  messageActionLabel,
  onMessageAction,
}: ActionBarProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()

  return (
    <View style={styles.container(bottomInset)} testID={testID}>
      <Divider />
      {
        message !== undefined && (
          <View style={styles.message}>
            <Icon color={theme.colors.icon.error} name="circleAlert" size="small" />
            <View style={styles.messageText}>
              <Text textColor="error" variant="bodySmall">
                {message}
              </Text>
            </View>
            {
              onMessageAction !== undefined
              && (
                <Button onPress={onMessageAction} size="small" variant="ghost">
                  {messageActionLabel ?? labels.showMessage}
                </Button>
              )
            }
          </View>
        )
      }
      <View style={styles.content}>
        {children}
      </View>
    </View>
  )
}

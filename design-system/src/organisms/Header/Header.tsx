/**
 * Header component - View + Text (titre) + Button(s) (actions)
 */

import { View } from 'react-native'

import { Button } from '../../atoms/button/button'
import { IconButton } from '../../atoms/icon-button/icon-button'
import { Text } from '../../atoms/text/text'

import { styles } from './header.styles'

import type { HeaderAction, HeaderProps } from './header.types'

const NO_ACTIONS: HeaderAction[] = []

export const Header = ({
  leftActions = NO_ACTIONS,
  rightActions = NO_ACTIONS,
  title,
  ...props
}: HeaderProps) => {
  return (
    <View style={styles.container} {...props}>
      <View style={styles.leftActions}>
        {
          leftActions.map((action, index) => {
            return (
              <HeaderActionButton
                action={action}
                // eslint-disable-next-line @eslint-react/no-array-index-key -- The actions are never reordered and have no id: their position identifies them
                key={index}
              />
            )
          })
        }
      </View>
      <View style={styles.title}>
        <Text align="center" numberOfLines={1} variant="h3">
          {title}
        </Text>
      </View>
      <View style={styles.rightActions}>
        {
          rightActions.map((action, index) => {
            return (
              <HeaderActionButton
                action={action}
                // eslint-disable-next-line @eslint-react/no-array-index-key -- The actions are never reordered and have no id: their position identifies them
                key={index}
              />
            )
          })
        }
      </View>
    </View>
  )
}

const HeaderActionButton = ({ action }: { readonly action: HeaderAction; }) => {
  if (action.icon !== undefined) {
    return (
      <IconButton
        accessibilityLabel={action.label ?? ''}
        icon={action.icon}
        onPress={action.onPress}
      />
    )
  }

  if (action.label !== undefined) {
    return (
      <Button onPress={action.onPress} size="small" variant="ghost">
        {action.label}
      </Button>
    )
  }

  return null
}

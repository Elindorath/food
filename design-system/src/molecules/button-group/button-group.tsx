/**
 * ButtonGroup component - Groupe de boutons liés
 */

import { View } from 'react-native'

import { Button } from '../../atoms/button/button'

import { styles as stylesheet } from './button-group.styles'

import type { ButtonGroupProps } from './button-group.types'

export const ButtonGroup = ({
  buttons,
  fullWidth = false,
  size = 'medium',
}: ButtonGroupProps) => {
  const styles = stylesheet.useVariants({
    fullWidth,
  })

  return (
    <View style={styles.container}>
      {
        buttons.map((button, index) => {
          const isLast = index === buttons.length - 1

          return (
            <View
              // eslint-disable-next-line @eslint-react/no-array-index-key -- The buttons are never reordered and have no id: their position identifies them
              key={index}
              style={styles.button}
            >
              <Button
                disabled={button.disabled}
                onPress={button.onPress}
                size={size}
                variant={button.variant ?? (isLast ? 'primary' : 'secondary')}
                fullWidth
              >
                {button.label}
              </Button>
            </View>
          )
        })
      }
    </View>
  )
}

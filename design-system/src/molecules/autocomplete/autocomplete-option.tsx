/**
 * AutocompleteOption component - One suggestion; the part matching the query is in bold
 */

import { Pressable } from 'react-native'

import { Text } from '../../atoms/text/text'

import { styles } from './autocomplete.styles'

import type { AutocompleteOptionProps } from './autocomplete.types'

export const AutocompleteOption = ({ testID, label, onPress, query = '' }: AutocompleteOptionProps) => {
  const start = query === '' ? -1 : label.toLocaleLowerCase().indexOf(query.toLocaleLowerCase())

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={
        () => {
          onPress?.()
        }
      }
      style={
        ({ pressed }) => {
          return styles.option(pressed)
        }
      }
      testID={testID}
    >
      {
        start === -1
          ? (
              <Text>
                {label}
              </Text>
            )
          : (
              <Text>
                {label.slice(0, start)}
                <Text variant="bodyStrong">
                  {label.slice(start, start + query.length)}
                </Text>
                {label.slice(start + query.length)}
              </Text>
            )
      }
    </Pressable>
  )
}

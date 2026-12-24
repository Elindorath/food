/**
 * Autocomplete component - Add field with suggestions and a « Créer » row
 */

import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Divider } from '../../atoms/divider/divider'
import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles as stylesheet } from './autocomplete.styles'
import { AutocompleteOption } from './autocomplete-option'

import type { AutocompleteProps } from './autocomplete.types'

export const Autocomplete = ({
  testID,
  accessibilityLabel,
  createLabel,
  onChangeText,
  onCreate,
  onSelectOption,
  options,
  placeholder,
  value,
}: AutocompleteProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const [isFocused, setIsFocused] = useState(false)
  const query = value.trim()
  const isSearching = isFocused || query !== ''

  const styles = stylesheet.useVariants({ isSearching })

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.field}>
        <Icon
          color={isSearching ? theme.colors.icon.default : theme.colors.icon.secondary}
          name={isSearching ? 'search' : 'plus'}
          size="small"
        />
        <TextInput
          accessibilityLabel={accessibilityLabel ?? placeholder}
          // Keeps the placeholder centered when iOS reuses the view of a multiline field (fixed in React Native 0.89).
          lineBreakModeIOS="tail"
          onBlur={
            () => {
              setIsFocused(false)
            }
          }
          onChangeText={onChangeText}
          onFocus={
            () => {
              setIsFocused(true)
            }
          }
          placeholder={placeholder}
          placeholderTextColor={theme.colors.text.tertiary}
          style={styles.input}
          value={value}
        />
      </View>
      {
        query !== '' && (options.length > 0 || onCreate !== undefined) && (
          <View style={styles.list}>
            {
              options.map((option) => {
                return (
                  <AutocompleteOption
                    key={option.key}
                    label={option.label}
                    onPress={
                      () => {
                        onSelectOption(option)
                      }
                    }
                    query={query}
                  />
                )
              })
            }
            {
              onCreate !== undefined && (
                <>
                  {options.length > 0 && <Divider />}
                  <Pressable
                    accessibilityRole="button"
                    onPress={
                      () => {
                        onCreate(query)
                      }
                    }
                    style={
                      ({ pressed }) => {
                        return styles.create(pressed)
                      }
                    }
                  >
                    <Icon color={theme.colors.icon.active} name="circlePlus" size="small" />
                    <Text textColor="link" variant="labelStrong">
                      {createLabel ?? labels.createOption(query)}
                    </Text>
                  </Pressable>
                </>
              )
            }
          </View>
        )
      }
    </View>
  )
}

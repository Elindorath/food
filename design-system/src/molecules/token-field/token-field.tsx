/**
 * TokenField component - Text entry that turns each picked suggestion into an InputChip
 */

import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'

import { AutocompleteOption } from '../autocomplete/autocomplete-option'

import { styles as stylesheet } from './token-field.styles'

import type { TokenFieldProps } from './token-field.types'

export const TokenField = ({
  testID,
  disabled = false,
  helperText,
  label,
  onChangeText,
  onSelectOption,
  options,
  placeholder,
  tokens = [],
  value,
}: TokenFieldProps) => {
  const { theme } = useUnistyles()
  const [isFocused, setIsFocused] = useState(false)
  const query = value.trim()

  const state = isFocused ? 'focused' : undefined
  const styles = stylesheet.useVariants({ state: disabled ? 'disabled' : state })

  return (
    <View style={styles.container} testID={testID}>
      {
        label !== undefined && (
          <Text variant="label">
            {label}
          </Text>
        )
      }
      <View style={styles.field}>
        {
          tokens.length > 0 && (
            <View style={styles.tokens}>
              {tokens}
            </View>
          )
        }
        <View style={styles.entry}>
          <Icon color={theme.colors.icon.secondary} name="search" size="small" />
          <TextInput
            accessibilityLabel={label ?? placeholder}
            editable={!disabled}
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
      </View>
      {
        query !== '' && options.length > 0 && (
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
          </View>
        )
      }
      {
        helperText !== undefined && (
          <Text textColor="secondary" variant="bodySmall">
            {helperText}
          </Text>
        )
      }
    </View>
  )
}

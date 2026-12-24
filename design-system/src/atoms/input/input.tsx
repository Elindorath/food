/**
 * Input component - Text input field
 */

import { BottomSheetTextInput, useBottomSheetInternal } from '@gorhom/bottom-sheet'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Text } from '../text/text'

import { styles as stylesheet } from './input.styles'

import type { BlurEvent, FocusEvent } from 'react-native'

import type { InputProps } from './input.types'

export const Input = ({
  accessory,
  editable = true,
  error,
  helperText,
  label,
  multiline = false,
  onBlur,
  onFocus,
  style,
  suffix,
  ...props
}: InputProps) => {
  const { theme } = useUnistyles()
  const [isFocused, setIsFocused] = useState(false)

  // In a BottomSheet, gorhom only lifts the sheet above the keyboard for its own text input.
  const Field = useBottomSheetInternal(true) === null ? TextInput : BottomSheetTextInput

  const handleFocus = (event: FocusEvent) => {
    setIsFocused(true)
    onFocus?.(event)
  }

  const handleBlur = (event: BlurEvent) => {
    setIsFocused(false)
    onBlur?.(event)
  }

  const styles = stylesheet.useVariants({
    multiline,
    state: pickState(editable, isFocused, error),
  })

  return (
    <View style={styles.container}>
      {
        label !== undefined && (
          <Text variant="label">
            {label}
          </Text>
        )
      }
      <View style={styles.field}>
        <Field
          {...props}
          editable={editable}
          // Keeps the placeholder centered when iOS reuses the view of a multiline field (fixed in React Native 0.89).
          lineBreakModeIOS={multiline ? undefined : 'tail'}
          multiline={multiline}
          onBlur={handleBlur}
          onFocus={handleFocus}
          placeholderTextColor={theme.colors.text.tertiary}
          style={[styles.input, style]}
        />
        {
          suffix !== undefined && (
            <Text textColor={editable ? 'secondary' : 'tertiary'}>
              {suffix}
            </Text>
          )
        }
        {accessory}
      </View>
      {renderMessage(error, helperText)}
    </View>
  )
}

/** Disabled wins over focus, and focus over the error. */
const pickState = (isEditable: boolean, isFocused: boolean, error: string | undefined) => {
  if (!isEditable) {
    return 'disabled'
  }

  if (isFocused) {
    return 'focused'
  }

  return error === undefined ? undefined : 'error'
}

/** The error replaces the helper text. */
const renderMessage = (error: string | undefined, helperText: string | undefined) => {
  if (error !== undefined && error !== '') {
    return (
      <Text textColor="error" variant="bodySmall">
        {error}
      </Text>
    )
  }

  return helperText === undefined
    ? null
    : (
        <Text textColor="secondary" variant="bodySmall">
          {helperText}
        </Text>
      )
}

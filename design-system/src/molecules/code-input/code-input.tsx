/**
 * CodeInput component - One-time code typed in one input, shown as one cell per digit
 */

import { useState } from 'react'
import { Platform, TextInput, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'
import { useLabels } from '../../technical/labels/labels'

import { styles as stylesheet } from './code-input.styles'

import type { CodeInputProps } from './code-input.types'

const DEFAULT_LENGTH = 6

export const CodeInput = ({
  testID,
  accessibilityLabel,
  autoFocus = false,
  error,
  length = DEFAULT_LENGTH,
  onChangeText,
  value,
}: CodeInputProps) => {
  const { theme } = useUnistyles()
  const labels = useLabels()
  const [isFocused, setIsFocused] = useState(false)
  // The cell that receives the next digit; the last one once the code is complete.
  const activeIndex = isFocused ? Math.min(value.length, length - 1) : -1

  const styles = stylesheet.useVariants({ hasError: error !== undefined })

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.field}>
        <View importantForAccessibility="no-hide-descendants" style={styles.cells} accessibilityElementsHidden>
          {
            Array.from({ length }, (_, index) => {
              return (
                <View key={index} style={styles.cell(index === activeIndex)}>
                  <Text variant="h4">
                    {value[index] ?? ''}
                  </Text>
                </View>
              )
            })
          }
        </View>
        <TextInput
          accessibilityLabel={accessibilityLabel ?? labels.code(length)}
          autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          autoFocus={autoFocus}
          keyboardType="number-pad"
          maxLength={length}
          onBlur={
            () => {
              setIsFocused(false)
            }
          }
          onChangeText={
            (text) => {
              return onChangeText?.(text.replaceAll(/\D/gu, '').slice(0, length))
            }
          }
          onFocus={
            () => {
              setIsFocused(true)
            }
          }
          style={styles.input}
          textContentType="oneTimeCode"
          value={value}
          caretHidden
        />
      </View>
      {
        error !== undefined && (
          <View style={styles.message}>
            <Icon color={theme.colors.icon.error} name="circleAlert" size="small" />
            <Text textColor="error" variant="bodySmall">
              {error}
            </Text>
          </View>
        )
      }
    </View>
  )
}

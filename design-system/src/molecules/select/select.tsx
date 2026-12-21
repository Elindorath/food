/**
 * Select component - Input-like field that opens a list of options
 */

import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../../atoms/icon/icon'
import { Text } from '../../atoms/text/text'

import { styles as stylesheet } from './select.styles'

import type { SelectProps } from './select.types'

export const Select = ({
  testID,
  disabled = false,
  error,
  helperText,
  label,
  onPress,
  open = false,
  placeholder,
  value,
}: SelectProps) => {
  const { theme } = useUnistyles()

  const styles = stylesheet.useVariants({
    state: pickState(disabled, open, error),
  })

  return (
    <View style={styles.container} testID={testID}>
      {
        label !== undefined && (
          <Text variant="label">
            {label}
          </Text>
        )
      }
      <Pressable
        accessibilityLabel={
          [label, value ?? placeholder].filter((part) => {
            return part !== undefined
          }).join(', ')
        }
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={
          () => {
            onPress?.()
          }
        }
        style={styles.field}
      >
        <View style={styles.value}>
          <Text textColor={(value === undefined || disabled) ? 'tertiary' : 'primary'}>
            {value ?? placeholder ?? ''}
          </Text>
        </View>
        <Icon
          color={disabled ? theme.colors.icon.tertiary : theme.colors.icon.secondary}
          name={open ? 'chevronUp' : 'chevronDown'}
        />
      </Pressable>
      {renderMessage(error, helperText)}
    </View>
  )
}

/** Disabled wins over the open list, and the open list over the error. */
const pickState = (isDisabled: boolean, isOpen: boolean, error: string | undefined) => {
  if (isDisabled) {
    return 'disabled'
  }

  if (isOpen) {
    return 'open'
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

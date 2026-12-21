/**
 * FormField component - Label + Input + ErrorMessage
 */

import { View } from 'react-native'

import { Input } from '../../atoms/input/input'
import { Text } from '../../atoms/text/text'

import { styles } from './form-field.styles'

import type { FormFieldProps } from './form-field.types'

export const FormField = ({
  label,
  required = false,
  ...props
}: FormFieldProps) => {
  return (
    <View style={styles.container}>
      {
        label !== undefined && (
          <Text variant="label">
            {label}
            {
              required && (
                <Text textColor="error" variant="label">
                  {' *'}
                </Text>
              )
            }
          </Text>
        )
      }
      <Input {...props} />
    </View>
  )
}

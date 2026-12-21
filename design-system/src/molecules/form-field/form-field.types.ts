/**
 * FormField component types
 */

import type { InputProps } from '../../atoms/input/input.types'

export type FormFieldProps = InputProps & {
  required?: boolean;
}

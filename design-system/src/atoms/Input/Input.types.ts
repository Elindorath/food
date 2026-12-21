/**
 * Input component types
 */

import type { ReactNode } from 'react'
import type { TextInputProps as RNTextInputProps } from 'react-native'

export type InputProps = RNTextInputProps & {

  /** Shown at the end of the field, after the suffix, e.g. an action button. */
  accessory?: ReactNode;

  /** An empty string marks the field invalid without a message. */
  error?: string;
  helperText?: string;
  label?: string;

  /** Unit shown after the value, e.g. "min" or "g". */
  suffix?: string;
  testID?: string;
}

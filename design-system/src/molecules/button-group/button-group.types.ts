/**
 * ButtonGroup component types
 */

import type { ButtonProps } from '../../atoms/button/button.types'

type ButtonGroupItem = {
  label: string;
  onPress: () => void;
  disabled?: boolean;

  /** Defaults to primary for the last button, secondary for the others. */
  variant?: NonNullable<ButtonProps['variant']>;
}

type ButtonGroupProps = {
  buttons: ButtonGroupItem[];
  fullWidth?: boolean;
  size?: NonNullable<ButtonProps['size']>;
}

export type { ButtonGroupItem, ButtonGroupProps }

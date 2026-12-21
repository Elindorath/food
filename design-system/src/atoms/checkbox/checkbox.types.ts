/**
 * Checkbox component types
 */

type CheckboxProps = {
  checked: CheckboxValue;

  accessibilityLabel?: string;
  disabled?: boolean;

  /** Receives the next state: a mixed checkbox becomes checked. Without it, the box only shows the state (inside a pressable row). */
  onChange?: (isChecked: boolean) => void;
  testID?: string;
}

type CheckboxValue = boolean | 'mixed'

export type { CheckboxProps, CheckboxValue }

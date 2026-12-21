/**
 * Switch component types
 */

export type SwitchProps = {
  value: boolean;
  accessibilityLabel?: string;
  disabled?: boolean;
  onValueChange?: (isOn: boolean) => void;
  testID?: string;
}

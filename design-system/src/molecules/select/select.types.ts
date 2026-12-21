/**
 * Select component types
 */

export type SelectProps = {
  disabled?: boolean;

  /** An empty string marks the field invalid without a message. */
  error?: string;
  helperText?: string;
  label?: string;

  /** Opens the options, usually in a BottomSheet. */
  onPress?: () => void;

  /** Options are open: active border and chevron up. */
  open?: boolean;
  placeholder?: string;
  testID?: string;

  /** Label of the selected option; the placeholder shows when it is missing. */
  value?: string;
}

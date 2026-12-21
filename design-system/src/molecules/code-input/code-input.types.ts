/**
 * CodeInput component types
 */

export type CodeInputProps = {

  /** Digits typed so far. */
  value: string;

  /** Built by the LabelsProvider from the length by default. */
  accessibilityLabel?: string;
  autoFocus?: boolean;

  /** Shown under the cells; turns every cell red. */
  error?: string;
  length?: number;
  onChangeText?: (value: string) => void;
  testID?: string;
}

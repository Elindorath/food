/**
 * SortButton component types
 */

export type SortButtonProps = {

  /** Current order, e.g. « Pertinence ». */
  value: string;

  /** Built by the LabelsProvider from the value by default. */
  accessibilityLabel?: string;
  onPress?: () => void;

  /** The LabelsProvider's by default. */
  prefix?: string;
  testID?: string;
}

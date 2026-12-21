/**
 * FilterButton component types
 */

export type FilterButtonProps = {

  /** Built by the LabelsProvider from the text and the count by default. */
  accessibilityLabel?: string;

  /** The LabelsProvider's by default. */
  children?: string;

  /** Number of active filters; the button is active above 0. */
  count?: number;
  onPress?: () => void;
  testID?: string;
}

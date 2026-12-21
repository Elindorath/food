/**
 * SegmentedControl component types
 */

type SegmentedControlOption<T extends string> = {
  label: string;
  value: T;
}

type SegmentedControlProps<T extends string> = {

  onChange: (value: T) => void;

  /** 2 to 5 options. */
  options: Array<SegmentedControlOption<T>>;
  value: T;
  accessibilityLabel?: string;
  testID?: string;
}

export type { SegmentedControlOption, SegmentedControlProps }

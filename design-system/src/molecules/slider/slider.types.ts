/**
 * Slider component types
 */

type SliderBaseProps = {
  max: number;
  min: number;
  disabled?: boolean;

  /** Value read by screen readers for a thumb, e.g. 45 → « 45 minutes ». */
  formatValue?: (value: number) => string;
  label?: string;
  maxLabel?: string;

  /** Ends of the scale under the track, e.g. « 5 min » and « 180 min ». */
  minLabel?: string;
  step?: number;
  testID?: string;

  /** Current value in words, e.g. « ≤ 45 min », so it never relies on the thumb position. */
  valueText?: string;
}

type SliderProps = SliderRangeProps | SliderSingleProps

type SliderRangeProps = SliderBaseProps & {
  range: true;
  value: [number, number];
  onChange?: (value: [number, number]) => void;
}

type SliderSingleProps = SliderBaseProps & {
  value: number;
  onChange?: (value: number) => void;
  range?: false;
}

export type { SliderProps, SliderRangeProps, SliderSingleProps }

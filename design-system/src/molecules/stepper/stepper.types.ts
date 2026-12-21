/**
 * Stepper component types
 */

export type StepperProps = {
  value: number;
  disabled?: boolean;
  label?: string;
  max?: number;
  min?: number;
  onChange?: (value: number) => void;
  step?: number;

  /** Unit after the value, e.g. « pers. ». */
  suffix?: string;
  testID?: string;
}

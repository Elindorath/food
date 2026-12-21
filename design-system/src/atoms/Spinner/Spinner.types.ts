/**
 * Spinner component types
 */

type SpinnerProps = {
  color?: string;
  size?: SpinnerSize;
  testID?: string;
}

type SpinnerSize = 'large' | 'medium' | 'small'

export type { SpinnerProps, SpinnerSize }

/**
 * ErrorState component types
 */

export type ErrorStateProps = {
  message: string;
  title: string;
  onRetry?: () => void;

  /** The LabelsProvider's by default. */
  retryLabel?: string;
  testID?: string;
}

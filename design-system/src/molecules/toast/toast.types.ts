/**
 * Toast component types
 */

type ToastProps = {
  message: string;
  actionLabel?: string;

  /** In ms. */
  duration?: number;
  onAction?: () => void;

  /** Called after `duration`: the parent unmounts the Toast. */
  onDismiss?: () => void;
  testID?: string;
  variant?: ToastVariant;
}

type ToastVariant = 'error' | 'info' | 'success' | 'warning'

export type { ToastProps, ToastVariant }

/**
 * Toast component types
 */

import type { Action } from '../../technical/action/action.types'

type ToastProps = {
  message: string;
  action?: Action;

  /** In ms. */
  duration?: number;

  /** Called after `duration`: the parent unmounts the Toast. */
  onDismiss?: () => void;
  testID?: string;
  variant?: ToastVariant;
}

type ToastVariant = 'error' | 'info' | 'success' | 'warning'

export type { ToastProps, ToastVariant }

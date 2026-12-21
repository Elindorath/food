/**
 * Banner component types
 */

import type { Action } from '../../technical/action/action.types'

type BannerProps = {
  message: string;
  action?: Action;

  /** The LabelsProvider's by default. */
  closeLabel?: string;

  /** Shows the close button. */
  onClose?: () => void;
  testID?: string;
  title?: string;
  variant?: BannerVariant;
}

type BannerVariant = 'error' | 'info' | 'success' | 'warning'

export type { BannerProps, BannerVariant }

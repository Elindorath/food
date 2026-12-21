/**
 * Banner component types
 */

type BannerProps = {
  message: string;
  actionLabel?: string;

  /** The LabelsProvider's by default. */
  closeLabel?: string;
  onAction?: () => void;

  /** Shows the close button. */
  onClose?: () => void;
  testID?: string;
  title?: string;
  variant?: BannerVariant;
}

type BannerVariant = 'error' | 'info' | 'success' | 'warning'

export type { BannerProps, BannerVariant }

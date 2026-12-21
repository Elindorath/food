/**
 * IconButton component types
 */

import type { IconName } from '../../tokens/icons/icons'

type IconButtonProps = {

  /** Read by screen readers: the button has no visible text. */
  accessibilityLabel: string;
  icon: IconName;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
  variant?: IconButtonVariant;
}

type IconButtonVariant = 'frost' | 'ghost' | 'primary' | 'secondary'

export type { IconButtonProps, IconButtonVariant }

/**
 * Icon component types
 */

import type { IconName } from '../../tokens/icons/icons'

type IconProps = {
  name: IconName;
  color?: string;

  /** Fills the glyph with its color (active star of Rating). */
  filled?: boolean;
  size?: IconSize;
  testID?: string;
}

type IconSize = 'large' | 'medium' | 'small' | 'xlarge'

export type { IconProps, IconSize }

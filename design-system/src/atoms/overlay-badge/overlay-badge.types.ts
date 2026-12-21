/**
 * OverlayBadge component types
 */

import type { IconName } from '../../tokens/icons/icons'

export type OverlayBadgeProps = {
  children: string;
  icon?: IconName;

  /** Glyph color: `icon.onDefault` by default, `icon.warning` for the rating star. */
  iconColor?: string;

  /** Fills the glyph (rating star). */
  iconFilled?: boolean;
  testID?: string;
}

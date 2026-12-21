/**
 * ListItem component types
 */

import type { SwitchProps } from '../../atoms/switch/switch.types'
import type { IconName } from '../../tokens/icons/icons'

type ListItemProps = {
  children: string;
  caption?: string;

  /** Label in text.error and leading icon in icon.error, for a row that deletes. */
  destructive?: boolean;
  leadingIcon?: IconName;

  /** Makes the row pressable. */
  onPress?: () => void;

  /** Status glyph before the caption: info, circleCheck or circleAlert depending on the tone. */
  showCaptionIcon?: boolean;
  showDivider?: boolean;

  /** After the value, e.g. its unit. */
  suffix?: string;
  testID?: string;

  /** Switch on the right, labelled by the row; replaces the trailing icon. */
  toggle?: Pick<SwitchProps, 'disabled' | 'onValueChange' | 'value'>;

  /** Color of the caption and its glyph. */
  tone?: ListItemTone;

  /** Glyph on the right: `chevronRight` for a row that navigates, `check` for the selected option. */
  trailingIcon?: ListItemTrailingIcon;

  /** Shown on the right, e.g. a quantity. */
  value?: string;
}

type ListItemTone = 'neutral' | 'success' | 'warning'

type ListItemTrailingIcon = 'check' | 'chevronRight'

export type { ListItemProps, ListItemTone, ListItemTrailingIcon }

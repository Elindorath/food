/**
 * SelectableItem component types
 */

type SelectableItemProps = {
  checked: boolean;
  children: string;
  caption?: string;
  onChange?: (isChecked: boolean) => void;

  /** Status glyph before the caption: info, circleCheck or circleAlert depending on the tone. */
  showCaptionIcon?: boolean;
  showDivider?: boolean;
  testID?: string;

  /** Color of the caption and its glyph. */
  tone?: SelectableItemTone;

  /** Shown on the right, e.g. « −250 g ». */
  value?: string;
}

type SelectableItemTone = 'neutral' | 'success' | 'warning'

export type { SelectableItemProps, SelectableItemTone }

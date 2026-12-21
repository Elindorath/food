/**
 * ChecklistItem component types
 */

export type ChecklistItemProps = {
  checked: boolean;
  children: string;

  /** Duration of a step, source of a shopping item. */
  caption?: string;

  /** Name of the VoiceOver action that does the same as onLongPress. */
  longPressLabel?: string;
  onChange?: (isChecked: boolean) => void;

  /** Secondary action on the row, e.g. opening the item's details. */
  onLongPress?: () => void;
  showDivider?: boolean;
  testID?: string;

  /** Shown on the right, e.g. « 125 g ». */
  value?: string;
}

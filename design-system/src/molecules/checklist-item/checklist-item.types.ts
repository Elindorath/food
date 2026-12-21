/**
 * ChecklistItem component types
 */

import type { Action } from '../../technical/action/action.types'

export type ChecklistItemProps = {
  checked: boolean;
  children: string;

  /** Duration of a step, source of a shopping item. */
  caption?: string;

  /** Secondary action on the row, e.g. opening the item's details. Its label names the matching VoiceOver action. */
  longPressAction?: Action;
  onChange?: (isChecked: boolean) => void;
  showDivider?: boolean;
  testID?: string;

  /** Shown on the right, e.g. « 125 g ». */
  value?: string;
}

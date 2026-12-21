/**
 * ActionBar component types
 */

import type { ReactNode } from 'react'

export type ActionBarProps = {

  /** Actions, side by side; give the main one `flex: 1`. */
  children: ReactNode;

  /** Bottom safe-area inset of the screen. */
  bottomInset?: number;

  /** Shown above the actions, e.g. « 2 champs à corriger ». */
  message?: string;

  /** The LabelsProvider's by default. */
  messageActionLabel?: string;

  /** Shows the message action, usually scrolling to the first error. */
  onMessageAction?: () => void;
  testID?: string;
}

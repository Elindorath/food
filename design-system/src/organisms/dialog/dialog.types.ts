/**
 * Dialog component types
 */

import type { ButtonGroupItem } from '../../molecules/button-group/button-group.types'

import type { ReactNode } from 'react'

export type DialogProps = {

  /** Dismiss first, confirm last; a deletion confirms with variant destructive. */
  actions: ButtonGroupItem[];

  /** Back button on Android. */
  onDismiss: () => void;
  title: string;
  visible: boolean;
  children?: ReactNode;
  message?: string;
  testID?: string;
}

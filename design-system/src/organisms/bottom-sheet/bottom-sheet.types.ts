/**
 * BottomSheet component types
 */

import type { ButtonGroupItem } from '../../molecules/button-group/button-group.types'

import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet'
import type { PropsWithChildren, ReactNode } from 'react'

type BottomSheetBodyProps = Pick<BottomSheetProps, 'actions' | 'children' | 'testID'> & {
  bottomInset: number;
  showActionsDivider: boolean;
}

type BottomSheetHeaderProps = Pick<BottomSheetProps, 'backLabel' | 'closeLabel' | 'onBack' | 'title'> & {
  onClose: () => void;
  showClose: boolean;
  showHandle: boolean;
}

type BottomSheetLayerProps = PropsWithChildren

type BottomSheetProps = {

  /** Called however the sheet closes: close button, scrim or swipe down. */
  onDismiss: () => void;
  visible: boolean;

  /** Dismiss first, confirm last. */
  actions?: ButtonGroupItem[];

  /** The LabelsProvider's by default. */
  backLabel?: string;

  /** Bottom safe-area inset of the screen. */
  bottomInset?: number;
  children?: ReactNode;

  /** The LabelsProvider's by default. */
  closeLabel?: string;

  /** Opens at full height whatever the height of its content, e.g. a search whose results come and go. */
  fill?: boolean;

  /** Shows the back button before the title, for a step inside the sheet. */
  onBack?: () => void;

  /** Divider above the actions, for content that scrolls under them. */
  showActionsDivider?: boolean;
  showClose?: boolean;
  showHandle?: boolean;
  testID?: string;
  title?: string;

  /** Top safe-area inset of the screen; the sheet never goes above it. */
  topInset?: number;
}

type BottomSheetScrimProps = BottomSheetBackdropProps & Pick<BottomSheetProps, 'closeLabel'> & {
  onClose: () => void;
  showClose: boolean;
}

export type {
  BottomSheetBodyProps,
  BottomSheetHeaderProps,
  BottomSheetLayerProps,
  BottomSheetProps,
  BottomSheetScrimProps,
}

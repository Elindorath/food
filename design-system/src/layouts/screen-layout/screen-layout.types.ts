/**
 * ScreenLayout component types
 */

import type { ButtonGroupItem } from '../../molecules/button-group/button-group.types'
import type { HeaderProps } from '../../organisms/header/header.types'

import type { ReactNode } from 'react'

type ScreenLayoutPadding = 'default' | 'none'

type ScreenLayoutProps = {

  /** Scrolls between the header and the footer. */
  children: ReactNode;

  /** Footer buttons, kept above the bottom inset. */
  actions?: ButtonGroupItem[];

  /** Bottom safe-area inset of the screen. */
  bottomInset?: number;
  header?: HeaderProps;

  /** With `default`, 16 around the content and 24 between blocks; with `none`, edge to edge. */
  padding?: ScreenLayoutPadding;
  testID?: string;

  /** Top safe-area inset of the screen. */
  topInset?: number;
}

export type { ScreenLayoutPadding, ScreenLayoutProps }

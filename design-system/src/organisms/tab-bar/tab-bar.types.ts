/**
 * TabBar component types
 */

import type { IconName } from '../../tokens/icons/icons'

import type { ReactNode } from 'react'

type TabBarItemProps = {
  icon: IconName;
  label: string;
  accessibilityLabel?: string;
  active?: boolean;
  onPress?: () => void;
  testID?: string;
}

type TabBarProps = {

  /** 3 to 5 TabBarItem elements sharing the width. */
  children: ReactNode;

  /** Bottom safe-area inset of the screen. */
  bottomInset?: number;
  testID?: string;
}

export type { TabBarItemProps, TabBarProps }

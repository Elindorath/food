/**
 * Header component types
 */

import type { IconName } from '../../tokens/icons/icons'

type HeaderAction = {
  onPress: () => void;
  icon?: IconName;
  label?: string;
}

type HeaderProps = {
  title: string;
  leftActions?: HeaderAction[];
  rightActions?: HeaderAction[];
  testID?: string;
}

export type { HeaderAction, HeaderProps }

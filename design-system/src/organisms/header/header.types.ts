/**
 * Header component types
 */

import type { Action } from '../../technical/action/action.types'
import type { IconName } from '../../tokens/icons/icons'

/** With an icon, the label names the icon button. */
type HeaderAction = Action & {
  icon?: IconName;
}

type HeaderProps = {
  title: string;
  leftActions?: HeaderAction[];
  rightActions?: HeaderAction[];
  testID?: string;
}

export type { HeaderAction, HeaderProps }

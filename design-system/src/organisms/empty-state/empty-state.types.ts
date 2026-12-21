/**
 * EmptyState component types
 */

import type { Action } from '../../technical/action/action.types'
import type { IconName } from '../../tokens/icons/icons'

type EmptyStateProps = {
  title: string;
  action?: Action;
  icon?: IconName;
  message?: string;
  size?: EmptyStateSize;
  testID?: string;
}

/**
 * - `page`: centered, when the screen has nothing else to show.
 * - `inline`: a left-aligned panel, when the screen keeps its controls.
 */
type EmptyStateSize = 'inline' | 'page'

export type { EmptyStateProps, EmptyStateSize }

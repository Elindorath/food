/**
 * EmptyState component types
 */

import type { IconName } from '../../tokens/icons/icons'

type EmptyStateProps = {
  title: string;
  actionLabel?: string;
  icon?: IconName;
  message?: string;
  onAction?: () => void;
  size?: EmptyStateSize;
  testID?: string;
}

/**
 * - `page`: centered, when the screen has nothing else to show.
 * - `inline`: a left-aligned panel, when the screen keeps its controls.
 */
type EmptyStateSize = 'inline' | 'page'

export type { EmptyStateProps, EmptyStateSize }

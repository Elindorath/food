/**
 * Badge component types
 */

import type { ReactNode } from 'react'

type BadgeProps = {
  children: ReactNode;
  size?: BadgeSize;
  testID?: string;
  variant?: BadgeVariant;
}

type BadgeSize = 'large' | 'medium' | 'small'

type BadgeVariant = 'error' | 'info' | 'primary' | 'success' | 'warning'

export type { BadgeProps, BadgeSize, BadgeVariant }

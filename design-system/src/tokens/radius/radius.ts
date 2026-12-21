/**
 * Design tokens for corner radius
 */

export const radius = {
  full: 9_999,
  lg: 12,
  md: 8,
  sm: 4,
} as const

export type Radius = typeof radius

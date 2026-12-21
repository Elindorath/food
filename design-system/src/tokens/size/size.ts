/**
 * Design tokens for component sizes
 */

export const size = {
  control: {
    lg: 52,
    md: 44,
    sm: 32,
  },
  header: 56,

  /** Minimum hit area of an interactive element */
  touchTarget: 44,
} as const

export type Size = typeof size

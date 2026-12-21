/**
 * Design tokens for animations
 * Durations are in milliseconds.
 */

import { Easing } from 'react-native'

type ControlPoint = { x: number; y: number; }

function bezier({ p1, p2 }: { p1: ControlPoint; p2: ControlPoint; }) {
  return Easing.bezier(p1.x, p1.y, p2.x, p2.y)
}

export const motion = {
  duration: {
    fast: 150,
    normal: 250,

    /** One half-cycle of the LoadingSkeleton pulse */
    pulse: 1_000,
    slow: 400,
  },
  easing: {
    enter: bezier({ p1: { x: 0, y: 0 }, p2: { x: 0, y: 1 } }),
    exit: bezier({ p1: { x: 0.3, y: 0 }, p2: { x: 1, y: 1 } }),
    standard: bezier({ p1: { x: 0.2, y: 0 }, p2: { x: 0, y: 1 } }),
  },
} as const

export type Motion = typeof motion

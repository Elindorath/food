/**
 * State and drag of a Slider thumb
 */

import { useEffect, useState } from 'react'
import { usePanGesture } from 'react-native-gesture-handler'
import { clamp, useDerivedValue, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { THUMB_SIZE } from './slider.styles'

type ThumbProps = ReturnType<typeof useThumb>

type ThumbState = {
  disabled: boolean;

  /** Values this thumb can take: the other thumb of a range bounds it. */
  lower: number;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  trackWidth: number;
  upper: number;
  value: number;
}

const snap = (value: number, { lower, min, step, upper }: Pick<ThumbState, 'lower' | 'min' | 'step' | 'upper'>) => {
  'worklet'

  return clamp(min + (Math.round((value - min) / step) * step), lower, upper)
}

/**
 * A thumb at `position`, in points from the left end of the track: that of `value`, except during a drag, when it
 * follows the finger. The drag runs on the UI thread, so the thumb keeps up while React renders the new value.
 */
const useThumb = (state: ThumbState) => {
  const { disabled, lower, max, min, onChange, step, trackWidth, upper, value } = state
  const usable = Math.max(0, trackWidth - THUMB_SIZE)
  const start = useSharedValue({ value, x: 0 })

  // Value under the finger, between two steps; `null` once React has rendered the last one.
  const dragged = useSharedValue<number | null>(null)
  const [dragCount, setDragCount] = useState(0)
  const position = useDerivedValue(() => {
    return max === min ? 0 : (((dragged.get() ?? value) - min) / (max - min)) * usable
  })

  /* eslint-disable @eslint-react/immutability -- `set()` is how Reanimated changes a shared value */
  useEffect(() => {
    dragged.set(null)
  }, [dragCount, dragged])
  /* eslint-enable @eslint-react/immutability */

  const pan = usePanGesture({
    enabled: !disabled && usable > 0,
    minDistance: 0,
    onBegin: ({ absoluteX }) => {
      start.set({ value: dragged.get() ?? value, x: absoluteX })
    },
    onFinalize: () => {
      scheduleOnRN(setDragCount, dragCount + 1)
    },
    // Unlike `onUpdate`, follows the finger from its first move, before iOS activates the gesture.
    onTouchesMove: ({ allTouches }) => {
      const [finger] = allTouches
      const bounds = { lower, min, step, upper }
      const next = clamp(start.get().value + (((finger.absoluteX - start.get().x) / usable) * (max - min)), lower, upper)
      const previousStep = snap(dragged.get() ?? value, bounds)
      const nextStep = snap(next, bounds)

      dragged.set(next)

      if (nextStep !== previousStep) {
        scheduleOnRN(onChange, nextStep)
      }
    },
  })

  return { ...state, pan, position }
}

export { snap, useThumb }
export type { ThumbProps }

/**
 * LoadingSkeleton component - Skeleton loaders pour différents contenus
 */

import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated } from 'react-native'

import { motion } from '../../tokens/motion/motion'

import { styles as stylesheet } from './loading-skeleton.styles'

import type { LoadingSkeletonProps } from './loading-skeleton.types'

const MIN_OPACITY = 0.3

export const LoadingSkeleton = ({
  height,
  type = 'rect',
  width,
  ...props
}: LoadingSkeletonProps) => {
  const [fadeAnim] = useState(() => {
    return new Animated.Value(MIN_OPACITY)
  })
  const [isReduceMotionEnabled, setIsReduceMotionEnabled] = useState(false)

  const styles = stylesheet.useVariants({
    type,
  })

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setIsReduceMotionEnabled)

    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduceMotionEnabled)

    return () => {
      subscription.remove()
    }
  }, [])

  useEffect(() => {
    // Without motion, the skeleton stays fully visible.
    if (isReduceMotionEnabled) {
      fadeAnim.setValue(1)

      return undefined
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          duration: motion.duration.pulse,
          toValue: 1,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          duration: motion.duration.pulse,
          toValue: MIN_OPACITY,
          useNativeDriver: true,
        }),
      ])
    )

    animation.start()

    return () => {
      animation.stop()
    }
  }, [fadeAnim, isReduceMotionEnabled])

  return (
    <Animated.View
      style={
        [
          styles.container(width, height),
          { opacity: fadeAnim },
        ]
      }
      {...props}
    />
  )
}

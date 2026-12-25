/**
 * Slider component - Maximum (single) or min–max (range) on a 44 px track
 */

import { useState } from 'react'
import { View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'

import { Text } from '../../atoms/text/text'
import { half } from '../../technical/half/half'
import { useLabels } from '../../technical/labels/labels'

import { animatedStyles, styles as stylesheet, THUMB_SIZE } from './slider.styles'
import { snap, useThumb } from './use-thumb'

import type { KeyDownEvent } from 'react-native'
import type { SharedValue } from 'react-native-reanimated'

import type { SliderProps } from './slider.types'
import type { ThumbProps } from './use-thumb'

const THUMB_RADIUS = half(THUMB_SIZE)

type BarProps = {
  readonly disabled: boolean;

  /** Position of the thumb at its right end. */
  readonly end: SharedValue<number>;

  /** Position of the thumb at its left end; without it, the bar starts at the left end of the rail. */
  readonly start?: SharedValue<number>;
}

export const Slider = (props: SliderProps) => {
  const {
    testID,
    disabled = false,
    formatValue,
    label,
    max,
    maxLabel,
    min,
    minLabel,
    step = 1,
    valueText,
  } = props
  const labels = useLabels()
  const [trackWidth, setTrackWidth] = useState(0)
  const textColor = disabled ? 'tertiary' : 'primary'
  const scale = { disabled, max, min, step, trackWidth }
  const [low, high] = props.range === true ? props.value : [min, props.value]
  const lowThumb = useThumb({ ...scale, lower: min, upper: high, value: low, onChange: (next) => {
    if (props.range === true) {
      props.onChange?.([next, high])
    }
  } })
  const highThumb = useThumb({ ...scale, lower: low, upper: max, value: high, onChange: (next) => {
    if (props.range === true) {
      props.onChange?.([low, next])
    } else {
      props.onChange?.(next)
    }
  } })

  const styles = stylesheet.useVariants({ isDisabled: disabled })

  return (
    <View style={styles.container} testID={testID}>
      {
        (label !== undefined || valueText !== undefined) && (
          <View style={styles.header}>
            <Text textColor={textColor} variant="label">
              {label ?? ''}
            </Text>
            {
              valueText !== undefined
              && (
                <Text textColor={textColor} variant="labelStrong">
                  {valueText}
                </Text>
              )
            }
          </View>
        )
      }
      <View
        onLayout={
          (event) => {
            setTrackWidth(event.nativeEvent.layout.width)
          }
        }
        style={styles.track}
      >
        <View style={styles.rail} />
        <Bar disabled={disabled} end={highThumb.position} start={props.range === true ? lowThumb.position : undefined} />
        {
          props.range === true
          && <Thumb {...lowThumb} accessibilityLabel={labels.rangeMinimum(label)} formatValue={formatValue} />
        }
        <Thumb
          {...highThumb}
          accessibilityLabel={props.range === true ? labels.rangeMaximum(label) : label}
          formatValue={formatValue}
        />
      </View>
      {
        (minLabel !== undefined || maxLabel !== undefined) && (
          <View style={styles.scale}>
            <Text textColor="tertiary" variant="caption">
              {minLabel ?? ''}
            </Text>
            <Text textColor="tertiary" variant="caption">
              {maxLabel ?? ''}
            </Text>
          </View>
        )
      }
    </View>
  )
}

// The bar runs between the thumb centers.
const Bar = ({ disabled, end, start }: BarProps) => {
  const styles = stylesheet.useVariants({ isDisabled: disabled })
  const barStyle = useAnimatedStyle(() => {
    const left = start === undefined ? 0 : start.get() + THUMB_RADIUS

    return { left, width: end.get() + THUMB_RADIUS - left }
  })

  return (
    <Animated.View style={[animatedStyles.bar, barStyle]}>
      <View style={styles.bar} />
    </Animated.View>
  )
}

const Thumb = ({
  accessibilityLabel,
  disabled,
  formatValue,
  lower,
  max,
  min,
  onChange,
  pan,
  position,
  step,
  upper,
  value,
}: ThumbProps & { readonly accessibilityLabel?: string; readonly formatValue?: (spoken: number) => string; }) => {
  const styles = stylesheet.useVariants({ isDisabled: disabled })
  const positionStyle = useAnimatedStyle(() => {
    return { transform: [{ translateX: position.get() }] }
  })

  const setValue = (next: number) => {
    const snapped = snap(next, { lower, min, step, upper })

    if (snapped !== value) {
      onChange(snapped)
    }
  }

  const handleKeyDown = (event: KeyDownEvent) => {
    const targets: Partial<{ [key: string]: number; }> = {
      ArrowDown: value - step,
      ArrowLeft: value - step,
      ArrowRight: value + step,
      ArrowUp: value + step,
      End: upper,
      Home: lower,
    }
    const target = targets[event.nativeEvent.key]

    if (target === undefined || disabled) {
      return
    }

    event.preventDefault()
    setValue(target)
  }

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[animatedStyles.thumb, positionStyle]}>
        {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-value -- React Native combines `text` with the range */}
        <View
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="adjustable"
          accessibilityState={{ disabled }}
          accessibilityValue={{ max, min, now: value, text: formatValue?.(value) }}
          focusable={!disabled}
          onAccessibilityAction={
            ({ nativeEvent }) => {
              if (!disabled) {
                setValue(value + (nativeEvent.actionName === 'increment' ? step : -step))
              }
            }
          }
          onKeyDown={handleKeyDown}
          style={styles.thumbTarget}
          accessible
        >
          <View style={styles.thumb} />
        </View>
      </Animated.View>
    </GestureDetector>
  )
}

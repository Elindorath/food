/**
 * Slider component - Maximum (single) or min–max (range) on a 44 px track
 */

import { useRef, useState } from 'react'
import { View } from 'react-native'

import { Text } from '../../atoms/text/text'
import { half } from '../../technical/half/half'
import { useLabels } from '../../technical/labels/labels'

import { styles as stylesheet, THUMB_SIZE } from './slider.styles'

import type { GestureResponderEvent, KeyDownEvent } from 'react-native'

import type { SliderProps } from './slider.types'

type ThumbProps = {
  readonly disabled: boolean;

  /** Values this thumb can take: the other thumb of a range bounds it. */
  readonly lower: number;
  readonly max: number;
  readonly min: number;
  readonly onChange: (value: number) => void;
  readonly step: number;
  readonly trackWidth: number;
  readonly upper: number;
  readonly value: number;
  readonly accessibilityLabel?: string;
  readonly formatValue?: (value: number) => string;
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
  const thumbProps = { disabled, formatValue, max, min, step, trackWidth }

  const styles = stylesheet.useVariants({ isDisabled: disabled })

  // The bar runs between the thumb centers; a single bar starts at the left end of the rail.
  const [barLeft, barRight] = props.range === true
    ? [offsetOf(props.value[0], thumbProps) + half(THUMB_SIZE), offsetOf(props.value[1], thumbProps) + half(THUMB_SIZE)]
    : [0, offsetOf(props.value, thumbProps) + half(THUMB_SIZE)]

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
        <View style={styles.bar(barLeft, barRight - barLeft)} />
        {
          props.range === true
            ? (
                <>
                  <Thumb
                    {...thumbProps}
                    accessibilityLabel={labels.rangeMinimum(label)}
                    lower={min}
                    onChange={
                      (next) => {
                        return props.onChange?.([next, props.value[1]])
                      }
                    }
                    upper={props.value[1]}
                    value={props.value[0]}
                  />
                  <Thumb
                    {...thumbProps}
                    accessibilityLabel={labels.rangeMaximum(label)}
                    lower={props.value[0]}
                    onChange={
                      (next) => {
                        return props.onChange?.([props.value[0], next])
                      }
                    }
                    upper={max}
                    value={props.value[1]}
                  />
                </>
              )
            : (
                <Thumb
                  {...thumbProps}
                  accessibilityLabel={label}
                  lower={min}
                  onChange={
                    (next) => {
                      return props.onChange?.(next)
                    }
                  }
                  upper={max}
                  value={props.value}
                />
              )
        }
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

const clamp = (value: number, lower: number, upper: number) => {
  return Math.min(upper, Math.max(lower, value))
}

const offsetOf = (value: number, { max, min, trackWidth }: Pick<ThumbProps, 'max' | 'min' | 'trackWidth'>) => {
  return max === min ? 0 : ((value - min) / (max - min)) * Math.max(0, trackWidth - THUMB_SIZE)
}

const Thumb = ({
  accessibilityLabel,
  disabled,
  formatValue,
  lower,
  max,
  min,
  onChange,
  step,
  trackWidth,
  upper,
  value,
}: ThumbProps) => {
  const styles = stylesheet.useVariants({ isDisabled: disabled })
  const dragRef = useRef({ offset: 0, pageX: 0 })
  const usable = Math.max(0, trackWidth - THUMB_SIZE)
  const offset = offsetOf(value, { max, min, trackWidth })

  const setValue = (next: number) => {
    const snapped = clamp(min + (Math.round((next - min) / step) * step), lower, upper)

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
    // eslint-disable-next-line react-native-a11y/has-valid-accessibility-value -- React Native combines `text` with the range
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
      onResponderGrant={
        (event: GestureResponderEvent) => {
          dragRef.current = { offset, pageX: event.nativeEvent.pageX }
        }
      }
      onResponderMove={
        (event: GestureResponderEvent) => {
          if (usable === 0) {
            return
          }

          const nextOffset = dragRef.current.offset + event.nativeEvent.pageX - dragRef.current.pageX

          setValue(min + ((nextOffset / usable) * (max - min)))
        }
      }
      onResponderTerminationRequest={
        () => {
          return false
        }
      }
      onStartShouldSetResponder={
        () => {
          return !disabled
        }
      }
      style={styles.thumbTarget(offset)}
      accessible
    >
      <View style={styles.thumb} />
    </View>
  )
}

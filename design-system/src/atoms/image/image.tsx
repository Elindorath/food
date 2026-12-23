/**
 * Image component - Picture with a fixed ratio, loading and error states
 */

import { useState } from 'react'
import { Image as RNImage, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Icon } from '../icon/icon'
import { Spinner } from '../spinner/spinner'

import { styles as stylesheet } from './image.styles'

import type { ImageProps } from './image.types'

type LoadState = 'error' | 'loaded' | 'loading'

/** Another source starts over: whether the previous picture showed or failed says nothing of it. */
export const Image = (props: ImageProps) => {
  return <SourceImage {...props} key={JSON.stringify(props.source)} />
}

const SourceImage = ({
  testID,
  accessibilityLabel,
  onLoad,
  ratio = '16:9',
  rounded = true,
  source,
  style,
}: ImageProps) => {
  const { theme } = useUnistyles()
  const [loadState, setLoadState] = useState<LoadState>('loading')

  const styles = stylesheet.useVariants({ ratio, rounded })

  // `onLoadStart` is left out: React Native calls it after `onLoad` for an image already loaded when the view mounts.
  return (
    <View style={[styles.container, style]} testID={testID}>
      {
        loadState !== 'error' && (
          <RNImage
            accessibilityLabel={accessibilityLabel}
            onError={
              () => {
                setLoadState('error')
              }
            }
            onLoad={
              () => {
                setLoadState('loaded')
                onLoad?.()
              }
            }
            resizeMode="cover"
            source={source}
            style={styles.image}
            accessibilityIgnoresInvertColors
          />
        )
      }
      {loadState === 'loading' && <Spinner color={theme.colors.icon.default} />}
      {
        loadState === 'error' && (
          <View accessibilityLabel={accessibilityLabel} accessibilityRole="image" accessible>
            <Icon color={theme.colors.icon.default} name="imageOff" />
          </View>
        )
      }
    </View>
  )
}

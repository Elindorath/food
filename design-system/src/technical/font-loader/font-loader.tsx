import { useFonts } from 'expo-font'
import { useEffect } from 'react'
import { View } from 'react-native'

import { Fonts } from '../../../assets/main'

import type { FontLoaderProps } from './font-loader.types'

// eslint-disable-next-line @typescript-eslint/promise-function-async -- `ReactNode` includes a Promise, but React does not render an async client component
export const FontLoader = ({ children, errorFallback = null, onFinish }: FontLoaderProps) => {
  const [areFontsLoaded, error] = useFonts(Fonts)
  const isFinished = areFontsLoaded || error !== null

  useEffect(() => {
    if (isFinished) {
      onFinish?.()
    }
  }, [isFinished, onFinish])

  if (error) {
    return errorFallback
  }

  if (!areFontsLoaded) {
    return <View />
  }

  return children
}

import { useLayoutEffect, useState } from 'react'
import { useUnistyles } from 'react-native-unistyles'

import type { RootStackParameterList } from '../types'

import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

/** A light status bar while the photo shows behind it, that of the theme otherwise. */
export const usePhotoStatusBar = (navigation: Pick<NativeStackNavigationProp<RootStackParameterList, 'recipeDetail'>, 'setOptions'>) => {
  const { rt } = useUnistyles()
  const [isLoaded, setIsLoaded] = useState(false)
  const [isBehindStatusBar, setIsBehindStatusBar] = useState(true)
  const isLight = rt.themeName === 'dark' || (isLoaded && isBehindStatusBar)

  useLayoutEffect(() => {
    navigation.setOptions({ statusBarStyle: isLight ? 'light' : 'dark' })
  }, [isLight, navigation])

  return {
    onPhotoScroll: setIsBehindStatusBar,
    onPhotoLoad: () => {
      setIsLoaded(true)
    },
  }
}

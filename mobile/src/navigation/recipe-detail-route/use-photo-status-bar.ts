import { useLayoutEffect, useState } from 'react'
import { useUnistyles } from 'react-native-unistyles'

import type { RootStackParameterList } from '../types'

import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

type Navigation = Pick<NativeStackNavigationProp<RootStackParameterList, 'recipeDetail'>, 'setOptions'>

/** A light status bar while the photo shows behind it, that of the theme otherwise. */
export const usePhotoStatusBar = (navigation: Navigation, photoUrl: string | undefined) => {
  const { rt } = useUnistyles()
  const [loadedUrl, setLoadedUrl] = useState<string>()
  const [isBehindStatusBar, setIsBehindStatusBar] = useState(true)
  const isLoaded = photoUrl !== undefined && photoUrl === loadedUrl
  const isLight = rt.themeName === 'dark' || (isLoaded && isBehindStatusBar)

  useLayoutEffect(() => {
    navigation.setOptions({ statusBarStyle: isLight ? 'light' : 'dark' })
  }, [isLight, navigation])

  return {
    onPhotoScroll: setIsBehindStatusBar,
    onPhotoLoad: () => {
      setLoadedUrl(photoUrl)
    },
  }
}

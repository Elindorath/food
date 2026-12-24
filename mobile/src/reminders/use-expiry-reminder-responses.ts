import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications'
import { useEffect } from 'react'

import { openingOf } from './expiry-notifications'

import type { NavigationProp } from '@react-navigation/native'

import type { RootStackParameterList } from '@/navigation/types'

/** Opens what an expiry reminder points at once touched, also when the touch launched the app. */
const useExpiryReminderResponses = (navigation: NavigationProp<RootStackParameterList>) => {
  const response = useLastNotificationResponse()

  useEffect(() => {
    const opening = (response === null || response === undefined) ? undefined : openingOf(response)

    if (opening === undefined) {
      return
    }

    clearLastNotificationResponse()

    if (opening.screen === 'inventory') {
      navigation.navigate('tabs', { screen: 'inventory' })

      return
    }

    navigation.navigate('tabs', { params: { initial: false, params: { ingredients: opening.ingredients }, screen: 'search' }, screen: 'recipes' })
  }, [navigation, response])
}

export { useExpiryReminderResponses }

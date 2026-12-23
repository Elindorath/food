import { onlineManager } from '@tanstack/react-query'
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network'
import { Linking } from 'react-native'

import type { NetworkState } from 'expo-network'

/** Links that force the app offline, and back, in development builds only. */
const FORCED_OFFLINE_LINKS = new Map([['food://dev/offline', true], ['food://dev/online', false]])

const readInitialState = async (onRead: (state: NetworkState) => void) => {
  try {
    onRead(await getNetworkStateAsync())
  } catch {
    // The listener reports the next change.
  }
}

/** Tells TanStack Query whether the device has a network: offline, it pauses the queries and the queued mutations. */
const watchNetwork = () => {
  onlineManager.setEventListener((setOnline) => {
    let isConnected = true
    let isForcedOffline = false

    const update = () => {
      setOnline(isConnected && !isForcedOffline)
    }

    // A state the system does not know counts as connected: the requests then tell.
    const handleState = (state: NetworkState) => {
      isConnected = state.isConnected !== false
      update()
    }

    const subscriptions = [addNetworkStateListener(handleState)]

    if (__DEV__) {
      subscriptions.push(Linking.addEventListener('url', ({ url }) => {
        isForcedOffline = FORCED_OFFLINE_LINKS.get(url) ?? isForcedOffline
        update()
      }))
    }

    void readInitialState(handleState)

    return () => {
      for (const subscription of subscriptions) {
        subscription.remove()
      }
    }
  })
}

export { watchNetwork }

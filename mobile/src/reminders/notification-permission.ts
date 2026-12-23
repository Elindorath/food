import { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications'
import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

import type { NotificationPermissionsStatus } from 'expo-notifications'
import type { EventSubscription } from 'react-native'

/** `undetermined` while the system can still ask. */
type NotificationPermission = 'denied' | 'granted' | 'undetermined'

/** Unknown until first read; read again each time the app comes back, the system settings having maybe changed. */
const store: { appState?: EventSubscription; permission?: NotificationPermission; } = {}
const listeners = new Set<() => void>()

/** Forgets the permission read, as the app starting does. */
const forgetNotificationPermission = () => {
  store.permission = undefined
}

const readPermission = async () => {
  return update(await getPermissionsAsync())
}

/** Asks the system, which shows its request only while the permission is undetermined. */
const requestNotificationPermission = async () => {
  return update(await requestPermissionsAsync())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)

  if (store.appState === undefined) {
    void readPermission()
    store.appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void readPermission()
      }
    })
  }

  return () => {
    listeners.delete(listener)

    if (listeners.size > 0) {
      return
    }

    store.appState?.remove()
    store.appState = undefined
  }
}

const toPermission = ({ canAskAgain, granted }: NotificationPermissionsStatus): NotificationPermission => {
  if (granted) {
    return 'granted'
  }

  return canAskAgain ? 'undetermined' : 'denied'
}

const update = (status: NotificationPermissionsStatus) => {
  const next = toPermission(status)

  if (next !== store.permission) {
    store.permission = next

    for (const listener of listeners) {
      listener()
    }
  }

  return next
}

/** The notification permission, undefined until read. */
const useNotificationPermission = () => {
  return useSyncExternalStore(subscribe, () => {
    return store.permission
  })
}

export { forgetNotificationPermission, requestNotificationPermission, useNotificationPermission }
export type { NotificationPermission }

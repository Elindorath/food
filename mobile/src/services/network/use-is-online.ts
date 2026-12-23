import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

const isOnline = () => {
  return onlineManager.isOnline()
}

const subscribe = (onChange: () => void) => {
  return onlineManager.subscribe(onChange)
}

/** Whether the device has a network. */
const useIsOnline = () => {
  return useSyncExternalStore(subscribe, isOnline)
}

export { useIsOnline }

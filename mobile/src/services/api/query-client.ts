import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient } from '@tanstack/react-query'

import { storage } from '@/utils/storage'

import appConfig from '../../../app.json'

import type { DefaultOptions, Query } from '@tanstack/react-query'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'

const CACHE_KEY = 'query-cache'
const CACHE_AGE_MS = Temporal.Duration.from({ hours: 168 }).total('milliseconds')

const defaultOptions: DefaultOptions = {
  mutations: {
    // Offline, a write fails at once rather than waiting for the network; those that wait say so.
    networkMode: 'always',
  },
  queries: {
    // At least the age of the stored cache, or the restored queries nobody reads yet would be dropped.
    gcTime: CACHE_AGE_MS,
    refetchOnWindowFocus: false,
    retry: 1,
  },
}

/** Whether the query is kept on the device: it was read in the last 7 days, and is not marked by `typedQuery`. */
const isKeptOnDevice = ({ meta, state }: Pick<Query, 'meta' | 'state'>) => {
  return state.data !== undefined && meta?.isTyped !== true && Date.now() - state.dataUpdatedAt < CACHE_AGE_MS
}

const persister = createAsyncStoragePersister({
  key: CACHE_KEY,
  storage: {
    getItem: (key) => {
      return storage.getString(key) ?? null
    },
    removeItem: (key) => {
      storage.remove(key)
    },
    setItem: (key, value) => {
      storage.set(key, value)
    },
  },
})

/** Keeps what the API answered on the device between launches; another version of the app starts without it. */
const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  buster: appConfig.expo.version,
  dehydrateOptions: {
    shouldDehydrateQuery: isKeptOnDevice,
    shouldDehydrateMutation: () => {
      return false
    },
  },
  maxAge: CACHE_AGE_MS,
  persister,
}

const queryClient = new QueryClient({ defaultOptions })

export { defaultOptions, persistOptions, queryClient }

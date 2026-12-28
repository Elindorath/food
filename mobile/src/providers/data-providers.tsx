import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'

import { applyStoredTheme, SettingsProvider } from '@/account/settings'
import { client } from '@/services/api/gen/.kubb/client'
import { persistOptions, queryClient } from '@/services/api/query-client'
import { startShoppingQueue } from '@/services/api/shopping-queue'
import { useSearchPreferencesSync } from '@/services/api/use-search-preferences-sync'
import { watchNetwork } from '@/services/network/watch-network'
import { sessionTransport } from '@/session/session-transport'
import { API_BASE_URL } from '@/utils/constants'

import type { ReactNode } from 'react'

client.setConfig({ baseURL: API_BASE_URL, transport: sessionTransport })
watchNetwork()
startShoppingQueue(queryClient)
// While the splash screen is still up: a change of theme takes a few frames to show.
applyStoredTheme()

/** The API's data, kept on the device, and the user's settings. */
const DataProviders = ({ children }: { readonly children: ReactNode; }) => {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SettingsProvider>
        <SearchPreferencesSync />
        {children}
      </SettingsProvider>
    </PersistQueryClientProvider>
  )
}

const SearchPreferencesSync = () => {
  useSearchPreferencesSync()

  return null
}

export { DataProviders }

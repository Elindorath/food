import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'

import { SettingsProvider } from '@/account/settings'
import { client } from '@/services/api/gen/.kubb/client'
import { persistOptions, queryClient } from '@/services/api/query-client'
import { startShoppingQueue } from '@/services/api/shopping-queue'
import { watchNetwork } from '@/services/network/watch-network'
import { API_BASE_URL } from '@/utils/constants'

import type { ReactNode } from 'react'

client.setConfig({ baseURL: API_BASE_URL })
watchNetwork()
startShoppingQueue(queryClient)

/** The API's data, kept on the device, and the user's settings. */
const DataProviders = ({ children }: { readonly children: ReactNode; }) => {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SettingsProvider>
        {children}
      </SettingsProvider>
    </PersistQueryClientProvider>
  )
}

export { DataProviders }

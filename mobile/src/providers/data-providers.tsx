import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { SettingsProvider } from '@/account/settings'
import { client } from '@/services/api/gen/.kubb/client'
import { API_BASE_URL } from '@/utils/constants'

import type { ReactNode } from 'react'

client.setConfig({ baseURL: API_BASE_URL })

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

/** The API's data and the user's settings. */
const DataProviders = ({ children }: { readonly children: ReactNode; }) => {
  return (
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        {children}
      </SettingsProvider>
    </QueryClientProvider>
  )
}

export { DataProviders }

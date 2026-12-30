import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { client } from './api/gen/.kubb/client'
import { App } from './app'
import { sessionTransport } from './session/session-transport'

import './styles.css'

client.setConfig({ baseURL: '/api', transport: sessionTransport })

const queryClient = new QueryClient({
  defaultOptions: {
    // A form is not filled again while the user types, and a refusal shows at once.
    queries: { refetchOnWindowFocus: false, retry: false },
  },
})

const root = document.querySelector('#root')

if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
}

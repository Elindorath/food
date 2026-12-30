import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { client } from './api/gen/.kubb/client'
import { App } from './app'

const SUMMARY = { accountCount: 2, guestCount: 1, ingredientCount: 575, recipeCount: 12, unknownAllergenCount: 40, unknownDietCount: 8 }

/** The administration, whose API answers every request with `body`. */
const renderApp = (body: object, httpStatus: number) => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => {
    return Response.json(body, { status: httpStatus })
  }))
  client.setConfig({ baseURL: 'https://food.test/api' })
  onTestFinished(cleanup)

  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <App />
    </QueryClientProvider>,
  )
}

describe('app', () => {
  it('should ask for a passkey without a session', async () => {
    expect.hasAssertions()

    const { findByRole } = renderApp({ code: 'authentication-required' }, 401)

    await expect(findByRole('button', { name: 'Se connecter avec une passkey' })).resolves.toBeDefined()
  })

  it('should turn away an account that is not an administrator', async () => {
    expect.hasAssertions()

    const { findByRole, queryByRole } = renderApp({ code: 'administrator-required' }, 403)

    const notice = await findByRole('alert')

    expect(notice.textContent).toBe('Votre compte n’est pas administrateur.')
    expect(queryByRole('navigation')).toBeNull()
  })

  it('should link the figures of the overview to their lists', async () => {
    expect.hasAssertions()

    const { findByRole } = renderApp(SUMMARY, 200)

    const link = await findByRole('link', { name: '40 Allergène inconnu' })

    expect(link.getAttribute('href')).toBe('#/ingredients?toReview=ALLERGENS')
  })
})

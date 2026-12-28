import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from '@testing-library/react-native'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS, SettingsProvider, useSettings } from '@/account/settings'
import { readStoredSettings, storeSettings } from '@/account/stored-settings'
import { openSession } from '@/session/session'
import { sessionTokens, USER_ID } from '@/session/session-stub'
import { renderHook, setOnline, waitFor } from '@/test-utilities'

import { client } from './gen/.kubb/client'
import { useSearchPreferencesSync } from './use-search-preferences-sync'

import type { ReactNode } from 'react'

import type { Settings } from '@/account/settings'

const EARLIER = '2026-12-20T10:00:00.000Z'
const LATER = '2026-12-20T11:00:00.000Z'
const NEVER_CHANGED = { changedAt: null, climateZoneCode: 'FR', seasonMatch: null }
const SAVED = { changedAt: EARLIER, climateZoneCode: 'RE', seasonMatch: 'NOT_OUT_OF_SEASON' }

const renderSync = async (stored: Partial<Settings> = {}) => {
  storeSettings({ ...DEFAULT_SETTINGS, ...stored })

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  const wrapper = ({ children }: { readonly children: ReactNode; }) => {
    return (
      <QueryClientProvider client={queryClient}>
        <SettingsProvider>
          {children}
        </SettingsProvider>
      </QueryClientProvider>
    )
  }

  const { result } = await renderHook(() => {
    useSearchPreferencesSync()

    return useSettings()
  }, { wrapper })

  return result
}

/** The account, which keeps what it is sent; `sent` holds the changes. */
const stubAccount = (preferences: unknown) => {
  const sent: unknown[] = []
  const account = { preferences, reads: 0, sent }

  client.setConfig({ baseURL: 'https://api.test' })
  vi.stubGlobal('fetch', vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    if (request.method === 'PUT') {
      const body: unknown = await request.json()

      account.preferences = body
      account.sent.push(body)
    } else {
      account.reads += 1
    }

    return Response.json(account.preferences)
  }))

  return account
}

describe(useSearchPreferencesSync, () => {
  it('should send nothing while signed out, and keep the time of the change', async () => {
    expect.assertions(3)

    const account = stubAccount(SAVED)
    const result = await renderSync()

    await act(() => {
      result.current.updateSettings({ seasonPreference: 'inSeason' })
    })

    expect(account).toMatchObject({ reads: 0, sent: [] })
    expect(result.current.settings.seasonPreference).toBe('inSeason')
    expect(readStoredSettings(DEFAULT_SETTINGS).searchPreferencesSync.changedAt).toBeDefined()
  })

  it('should take the preferences of the account, over those chosen before the sign-in', async () => {
    expect.hasAssertions()

    openSession(sessionTokens())

    const account = stubAccount(SAVED)
    const result = await renderSync({ searchPreferencesSync: { changedAt: LATER }, seasonPreference: 'inSeason' })

    await waitFor(() => {
      expect(result.current.settings).toMatchObject({ climateZoneCode: 'RE', searchPreferencesSync: { userId: USER_ID }, seasonPreference: 'notOutOfSeason' })
    })

    expect(account.sent).toStrictEqual([])
  })

  it('should give an account without preferences those chosen before the sign-in', async () => {
    expect.hasAssertions()

    openSession(sessionTokens())

    const account = stubAccount(NEVER_CHANGED)
    const result = await renderSync({ searchPreferencesSync: { changedAt: LATER }, seasonPreference: 'inSeason' })

    await waitFor(() => {
      expect(result.current.settings.searchPreferencesSync).toStrictEqual({ userId: USER_ID })
    })

    expect(result.current.settings.seasonPreference).toBe('inSeason')
    expect(account.sent).toStrictEqual([{ changedAt: LATER, climateZoneCode: 'FR', seasonMatch: 'IN_SEASON' }])
  })

  it('should not give an account the preferences of another one', async () => {
    expect.hasAssertions()

    openSession(sessionTokens())

    const account = stubAccount(NEVER_CHANGED)
    const result = await renderSync({ searchPreferencesSync: { userId: 'someone-else', changedAt: LATER }, seasonPreference: 'inSeason' })

    await waitFor(() => {
      expect(result.current.settings).toMatchObject({ searchPreferencesSync: { userId: USER_ID }, seasonPreference: 'any' })
    })

    expect(account.sent).toStrictEqual([])
  })

  it('should send a change made offline once back online', async () => {
    expect.hasAssertions()

    openSession(sessionTokens())

    const account = stubAccount(SAVED)
    const result = await renderSync({ climateZoneCode: 'RE', searchPreferencesSync: { userId: USER_ID }, seasonPreference: 'notOutOfSeason' })

    await waitFor(() => {
      expect(account.reads).toBe(1)
    })

    await setOnline(false)
    await act(() => {
      result.current.updateSettings({ seasonPreference: 'any' })
    })

    expect(account.sent).toStrictEqual([])

    await setOnline(true)

    await waitFor(() => {
      expect(account.sent).toMatchObject([{ climateZoneCode: 'RE', seasonMatch: null }])
    })
    await waitFor(() => {
      expect(result.current.settings).toMatchObject({ climateZoneCode: 'RE', searchPreferencesSync: { userId: USER_ID }, seasonPreference: 'any' })
    })
  })
})

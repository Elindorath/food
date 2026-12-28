import { queryOptions, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'

import { useSettings } from '@/account/settings'
import { toSeasonMatchKey, toSeasonPreference } from '@/components/search/season-filter'
import { useSessionState } from '@/session/session'

import { getSearchPreferences } from './gen/clients/getSearchPreferences'
import { setSearchPreferences } from './gen/clients/setSearchPreferences'
import { typedQuery } from './typed-query'

import type { Settings } from '@/account/settings'

import type { SearchPreferences } from './gen/types/SearchPreferences'

/** The preferences of the device, with the account signed in. */
type DevicePreferences = Pick<Settings, 'climateZoneCode' | 'searchPreferencesSync' | 'seasonPreference'> & { userId: string | undefined; }

/**
 * Keeps the climate zone and the season preference the same on the device and in the account, while signed in: read at
 * launch, sent at each change, or once back online.
 */
export const useSearchPreferencesSync = () => {
  const { changeSettings, settings } = useSettings()
  const { climateZoneCode, searchPreferencesSync, seasonPreference } = settings
  const { changedAt } = searchPreferencesSync
  const { session } = useSessionState()
  const userId = session?.userId
  const { data: preferences } = useQuery({
    ...exchangeOptions({ userId, climateZoneCode, searchPreferencesSync, seasonPreference }),
    enabled: userId !== undefined,
    // An earlier answer to the same preferences may be out of date.
    gcTime: 0,
  })

  useEffect(() => {
    if (preferences !== undefined) {
      changeSettings((current) => {
        // Changed again in the meantime, the preferences of the device are the latest: the next exchange sends them.
        return current.searchPreferencesSync.changedAt === changedAt ? withPreferences(current, preferences, userId) : current
      })
    }
  }, [changedAt, changeSettings, preferences, userId])
}

/**
 * The preferences of the account, once those of the device are sent if they changed since. Those chosen before any
 * sign-in only go to an account without preferences.
 */
const exchange = async ({ userId, climateZoneCode, searchPreferencesSync, seasonPreference }: DevicePreferences, signal: AbortSignal) => {
  const { userId: lastUserId, changedAt } = searchPreferencesSync

  if (changedAt === undefined || (lastUserId !== undefined && lastUserId !== userId)) {
    return getSearchPreferences({ signal }).unwrap()
  }

  if (lastUserId === undefined) {
    const saved = await getSearchPreferences({ signal }).unwrap()

    if (saved.changedAt !== null) {
      return saved
    }
  }

  return setSearchPreferences({ body: { changedAt, climateZoneCode, seasonMatch: toSeasonMatchKey(seasonPreference) }, signal }).unwrap()
}

const exchangeOptions = (device: DevicePreferences) => {
  return queryOptions({
    ...typedQuery,
    queryKey: [{ url: '/me/search-preferences' }, device],
    queryFn: async ({ signal }) => {
      return exchange(device, signal)
    },
  })
}

/** The settings with the preferences of the account. */
const withPreferences = (settings: Settings, { climateZoneCode, seasonMatch }: SearchPreferences, userId: string | undefined): Settings => {
  return { ...settings, climateZoneCode, searchPreferencesSync: { userId }, seasonPreference: toSeasonPreference(seasonMatch) }
}

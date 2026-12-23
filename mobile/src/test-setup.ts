import { i18n } from '@lingui/core'
import { onlineManager } from '@tanstack/react-query'
import { StyleSheet } from 'react-native-unistyles'
import { installImplementation } from 'temporal-polyfill/shim'
import { beforeEach, vi } from 'vitest'

import { messages } from './locales/fr/messages.po'
import { forgetNotificationPermission } from './reminders/notification-permission'
import { storage } from './utils/storage'

// Tests run on the polyfill, as the app does on Hermes, rather than on Node's own Temporal.
installImplementation()

// Tests read the French source texts, whatever the machine's language.
i18n.loadAndActivate({ locale: 'fr', messages })
// cspell:words celsius
vi.mock(import('expo-localization'), () => {
  return {
    getCalendars: () => {
      return [{ calendar: null, firstWeekday: null, timeZone: null, uses24hourClock: true }]
    },
    getLocales: () => {
      return [{
        currencyCode: 'EUR',
        currencySymbol: '€',
        decimalSeparator: ',',
        digitGroupingSeparator: ' ',
        languageCode: 'fr',
        languageCurrencyCode: 'EUR',
        languageCurrencySymbol: '€',
        languageRegionCode: 'FR',
        languageScriptCode: null,
        languageTag: 'fr-FR',
        measurementSystem: 'metric',
        regionCode: 'FR',
        temperatureUnit: 'celsius',
        textDirection: 'ltr',
      }]
    },
  }
})

/*
 * Vitest-native mocks Unistyles 3.7, whose `useVariants` returns nothing.
 * Components render the styles it returns, as `react-native-unistyles/metro` requires.
 */
const create = StyleSheet.create.bind(StyleSheet)

type MockedStyles = { useVariants: (variants: unknown) => unknown; }

/* eslint-disable @typescript-eslint/no-unsafe-type-assertion -- The mock adds `useVariants` to the styles, which Unistyles' types leave out */
StyleSheet.create = ((stylesheet: Parameters<typeof create>[0]) => {
  const styles = create(stylesheet) as unknown as MockedStyles
  const { useVariants } = styles

  const useVariantsReturningStyles = (variants: unknown) => {
    useVariants(variants)

    return styles
  }

  styles.useVariants = useVariantsReturningStyles

  return styles
}) as unknown as typeof StyleSheet.create
/* eslint-enable @typescript-eslint/no-unsafe-type-assertion */

// The system date picker is a native view: tests fire its `valueChange` on this placeholder.
vi.mock(import('@expo/ui/community/datetime-picker'), async () => {
  const { createElement } = await import('react')
  const { View } = await import('react-native')

  return { default: (props: object) => {
    return createElement(View, { testID: 'date-picker', ...props })
  } }
})

// Native module: Node's crypto provides the bytes.
vi.mock(import('expo-crypto'), async () => {
  const { randomFillSync } = await import('node:crypto')

  return {
    getRandomValues: (values) => {
      return randomFillSync(values)
    },
  }
})

// Native module: the notifications were never asked for, and no notification was touched.
vi.mock(import('expo-notifications'), async (importOriginal) => {
  const { PermissionStatus: Status } = await import('expo')
  const original = await importOriginal()

  return {
    ...original,
    cancelAllScheduledNotificationsAsync: vi.fn<typeof original.cancelAllScheduledNotificationsAsync>(async () => {
      // Nothing is scheduled outside the device.
    }),
    clearLastNotificationResponse: vi.fn<typeof original.clearLastNotificationResponse>(),
    getPermissionsAsync: vi.fn<typeof original.getPermissionsAsync>(async () => {
      return { canAskAgain: true, expires: 'never', granted: false, status: Status.UNDETERMINED }
    }),
    requestPermissionsAsync: vi.fn<typeof original.requestPermissionsAsync>(async () => {
      return { canAskAgain: false, expires: 'never', granted: true, status: Status.GRANTED }
    }),
    scheduleNotificationAsync: vi.fn<typeof original.scheduleNotificationAsync>(async () => {
      return 'notification'
    }),
    setNotificationCategoryAsync: vi.fn<typeof original.setNotificationCategoryAsync>(async (identifier, actions) => {
      return { identifier, actions, options: {} }
    }),
    setNotificationChannelAsync: vi.fn<typeof original.setNotificationChannelAsync>(async () => {
      return null
    }),
    setNotificationHandler: vi.fn<typeof original.setNotificationHandler>(),
    useLastNotificationResponse: vi.fn<typeof original.useLastNotificationResponse>(() => {
      return null
    }),
  }
})

// Each test starts online on a fresh install: nothing stored on the device, the notification permission not read yet.
// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- A setup file's hook runs before each test of every file
beforeEach(() => {
  onlineManager.setOnline(true)
  storage.clearAll()
  forgetNotificationPermission()
})

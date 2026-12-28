import { i18n } from '@lingui/core'
import { onlineManager } from '@tanstack/react-query'
import { StyleSheet } from 'react-native-unistyles'
import { installImplementation } from 'temporal-polyfill/shim'
import { beforeEach, vi } from 'vitest'

import { messages } from './locales/fr/messages.po'
import { forgetNotificationPermission } from './reminders/notification-permission'
import { forgetSessionState } from './session/session'
import { storage } from './utils/storage'

import type { File as DeviceFileClass } from 'expo-file-system'
import type { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import type { getCameraPermissionsAsync, launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker'
import type { Passkey as PasskeyClass } from 'react-native-passkey'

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

// Native module: the keychain lasts as long as the test file, and a first launch empties it.
vi.mock(import('expo-secure-store'), () => {
  const keychain = new Map<string, string>()

  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
    deleteItemAsync: async (key) => {
      keychain.delete(key)
    },
    getItem: (key) => {
      return keychain.get(key) ?? null
    },
    setItem: (key, value) => {
      keychain.set(key, value)
    },
  }
})

// Native module: tests answer for the device.
vi.mock(import('react-native-passkey'), () => {
  // eslint-disable-next-line @typescript-eslint/naming-convention, @typescript-eslint/no-unsafe-type-assertion -- The library's class, of which the app calls two methods
  return { Passkey: { create: vi.fn<typeof PasskeyClass.create>(), get: vi.fn<typeof PasskeyClass.get>() } as unknown as typeof PasskeyClass }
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

// Native module: the camera is allowed, and both pickers are cancelled.
vi.mock(import('expo-image-picker'), async () => {
  const { PermissionStatus: Status } = await import('expo')
  const granted = { canAskAgain: true, expires: 'never', granted: true, status: Status.GRANTED } as const
  const cancelled = { assets: null, canceled: true } as const

  return {
    getCameraPermissionsAsync: vi.fn<typeof getCameraPermissionsAsync>(async () => {
      return granted
    }),
    launchCameraAsync: vi.fn<typeof launchCameraAsync>(async () => {
      return cancelled
    }),
    launchImageLibraryAsync: vi.fn<typeof launchImageLibraryAsync>(async () => {
      return cancelled
    }),
    requestCameraPermissionsAsync: vi.fn<typeof requestCameraPermissionsAsync>(async () => {
      return granted
    }),
  }
})

/* eslint-disable @typescript-eslint/naming-convention, @typescript-eslint/no-unsafe-type-assertion -- The modules name these exports; the app only calls these members */
// Native module: the image saved is named after its source.
vi.mock(import('expo-image-manipulator'), () => {
  const manipulate = vi.fn<(uri: string) => unknown>((uri) => {
    return {
      renderAsync: async () => {
        return {
          saveAsync: async () => {
            return { uri: `${uri}.jpg` }
          },
        }
      },
    }
  })

  return {
    ImageManipulator: { manipulate } as unknown as typeof ImageManipulator,
    SaveFormat: { JPEG: 'jpeg' } as unknown as typeof SaveFormat,
  }
})

// Native module: a file holds its own address, and one named « missing » cannot be read.
vi.mock(import('expo-file-system'), () => {
  class DeviceFile {

    private readonly uri: string

    public constructor(uri: string) {
      this.uri = uri
    }

    public async bytes() {
      if (this.uri.includes('missing')) {
        throw new Error('No such file')
      }

      const encoder = new TextEncoder()

      return encoder.encode(this.uri)
    }

  }

  return { File: DeviceFile as unknown as typeof DeviceFileClass }
})
/* eslint-enable @typescript-eslint/naming-convention, @typescript-eslint/no-unsafe-type-assertion */

// Each test starts online on a fresh install: nothing stored on the device, the notification permission not read yet.
// eslint-disable-next-line vitest/no-hooks, vitest/require-top-level-describe -- A setup file's hook runs before each test of every file
beforeEach(() => {
  onlineManager.setOnline(true)
  storage.clearAll()
  forgetSessionState()
  forgetNotificationPermission()
})

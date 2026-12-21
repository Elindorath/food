import { i18n } from '@lingui/core'
import { StyleSheet } from 'react-native-unistyles'
import { installImplementation } from 'temporal-polyfill/shim'
import { vi } from 'vitest'

import { messages } from './locales/fr/messages.po'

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

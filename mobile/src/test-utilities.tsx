import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { onlineManager } from '@tanstack/react-query'
import { act, render as baseRender, renderHook as baseRenderHook } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { DesignSystemLabelsProvider } from './design-system-labels-provider'

import type { RenderHookOptions, RenderOptions } from '@testing-library/react-native'
import type { ComponentType, ReactElement, ReactNode } from 'react'

export { fireEvent, screen, waitFor, within } from '@testing-library/react-native'

type Wrapper = ComponentType<WrapperProps>
type WrapperProps = { readonly children: ReactNode; }

/** The moment a local date and time, e.g. "2026-11-11T18:40", falls on in the device's time zone. */
const instantAt = (dateTime: string) => {
  return Temporal.PlainDateTime.from(dateTime).toZonedDateTime(Temporal.Now.timeZoneId()).toInstant()
}

const render = async (element: ReactElement, options: RenderOptions = {}) => {
  return baseRender(element, { ...options, wrapper: withProviders(options.wrapper) })
}

const renderHook = async <Result, Props>(hook: (props: Props) => Result, options: RenderHookOptions<Props> = {}) => {
  return baseRenderHook(hook, { ...options, wrapper: withProviders(options.wrapper) })
}

/** Cuts the network, or brings it back. */
const setOnline = async (isOnline: boolean) => {
  await act(() => {
    onlineManager.setOnline(isOnline)
  })
}

/** The app-wide providers, around the test's own `wrapper` if it has one. */
const withProviders = (Inner?: Wrapper): Wrapper => {
  const Providers = ({ children }: WrapperProps) => {
    return (
      <I18nProvider i18n={i18n}>
        <GestureHandlerRootView>
          <DesignSystemLabelsProvider>
            {
              Inner
                ? (
                    <Inner>
                      {children}
                    </Inner>
                  )
                : children
            }
          </DesignSystemLabelsProvider>
        </GestureHandlerRootView>
      </I18nProvider>
    )
  }

  return Providers
}

export { instantAt, render, renderHook, setOnline }

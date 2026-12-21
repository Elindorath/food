import { FontLoader } from '@food/design-system'
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { Trans } from '@lingui/react/macro'
import { hide, preventAutoHideAsync } from 'expo-splash-screen'
import { Text } from 'react-native'

import { DesignSystemLabelsProvider } from '@/design-system-labels-provider'

import type { ReactNode } from 'react'

// The splash screen stays up until the design-system fonts are ready.
void preventAutoHideAsync()

const hideSplashScreen = () => {
  hide()
}

/** The translations, and the design-system's texts and fonts, which every screen needs. */
const StartupProviders = ({ children }: { readonly children: ReactNode; }) => {
  return (
    <I18nProvider i18n={i18n}>
      <DesignSystemLabelsProvider>
        <FontLoader
          errorFallback={
            <Text>
              <Trans>
                {'Impossible de charger les polices'}
              </Trans>
            </Text>
          }
          onFinish={hideSplashScreen}
        >
          {children}
        </FontLoader>
      </DesignSystemLabelsProvider>
    </I18nProvider>
  )
}

export { StartupProviders }

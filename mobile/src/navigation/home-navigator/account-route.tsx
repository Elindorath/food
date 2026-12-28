import { useLingui } from '@lingui/react/macro'

import { useSettings } from '@/account/settings'
import { useReminderSettings } from '@/reminders/use-reminder-settings'
import { AccountScreen } from '@/screens/account-screen/account-screen'
import { useAccountActions } from '@/services/api/use-account-actions'
import { useClimateZones } from '@/services/api/use-climate-zones'
import { useProfile } from '@/services/api/use-profile'
import { useShoppingQueue } from '@/services/api/use-shopping-queue'
import { useSessionState } from '@/session/session'

import appConfig from '../../../app.json'

import type { HomeStackParameterList, RootStackParameterList, TabParameterList } from '../types'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type AccountRouteProps = CompositeScreenProps<
  NativeStackScreenProps<HomeStackParameterList, 'account'>,
  CompositeScreenProps<BottomTabScreenProps<TabParameterList>, NativeStackScreenProps<RootStackParameterList>>
>

/** The settings of the device, and the account once signed in. */
export const AccountRoute = ({ navigation }: AccountRouteProps) => {
  const { settings } = useSettings()
  const { reminder } = useReminderSettings()
  const { t } = useLingui()
  const { session } = useSessionState()
  const { data: climateZones } = useClimateZones()
  const profile = useProfile()
  const { hasWaiting } = useShoppingQueue()
  const account = useAccountActions()

  return (
    <AccountScreen
      climateZone={
        climateZones?.find(({ code }) => {
          return code === settings.climateZoneCode
        })?.label
      }
      error={account.deletionError === null ? undefined : t`Votre compte n’a pas pu être supprimé. Vérifiez la connexion et réessayez.`}
      hasUnsentChanges={hasWaiting}
      isSignedIn={session !== undefined}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onDeleteAccount={account.delete}
      onDismissError={account.dismissError}
      onOpenFoodPreferences={
        () => {
          navigation.navigate('foodPreferences')
        }
      }
      onOpenLanguage={
        () => {
          navigation.navigate('language')
        }
      }
      onOpenReminders={
        () => {
          navigation.navigate('reminders')
        }
      }
      onOpenTheme={
        () => {
          navigation.navigate('theme')
        }
      }
      onOpenUnitSystem={
        () => {
          navigation.navigate('unitSystem')
        }
      }
      onSignIn={
        () => {
          navigation.navigate('auth', { screen: 'signIn' })
        }
      }
      onSignOut={account.signOut}
      profile={profile}
      settings={{ ...settings, reminder }}
      version={appConfig.expo.version}
    />
  )
}

import { Linking } from 'react-native'

import { useReminderSettings } from '@/reminders/use-reminder-settings'
import { RemindersScreen } from '@/screens/reminders-screen/reminders-screen'

import type { HomeStackParameterList } from '../types'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

/** The reminders of the account; turning them on asks the system for the notifications. */
const RemindersRoute = ({ navigation }: NativeStackScreenProps<HomeStackParameterList, 'reminders'>) => {
  const { change, notificationsDenied, reminder } = useReminderSettings()

  return (
    <RemindersScreen
      notificationsDenied={notificationsDenied}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={
        (next) => {
          void change(next)
        }
      }
      onOpenSystemSettings={
        () => {
          void Linking.openSettings()
        }
      }
      value={reminder}
    />
  )
}

export { RemindersRoute }

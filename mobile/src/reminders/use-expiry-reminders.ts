import { setNotificationHandler } from 'expo-notifications'

import { useExpiryReminderResponses } from './use-expiry-reminder-responses'
import { useExpiryReminderSchedule } from './use-expiry-reminder-schedule'

import type { NavigationProp } from '@react-navigation/native'

import type { RootStackParameterList } from '@/navigation/types'

// A reminder due while the app is open shows as it would outside.
setNotificationHandler({
  handleNotification: async () => {
    return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }
  },
})

/** Schedules the expiry reminders, and opens what they point at once touched. */
const useExpiryReminders = (navigation: NavigationProp<RootStackParameterList>) => {
  useExpiryReminderSchedule()
  useExpiryReminderResponses(navigation)
}

export { useExpiryReminders }

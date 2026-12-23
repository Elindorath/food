import { useSettings } from '@/account/settings'

import { requestNotificationPermission, useNotificationPermission } from './notification-permission'

import type { Reminder } from '@/account/settings'

/** The reminders of the account, turned on only while the notifications can deliver them. */
const useReminderSettings = () => {
  const { settings, updateSettings } = useSettings()
  const permission = useNotificationPermission()

  return {
    notificationsDenied: permission === 'denied',
    reminder: { ...settings.reminder, enabled: settings.reminder.enabled && permission === 'granted' },

    /** Turning the reminders on asks the system first, while it has not asked yet. */
    change: async (reminder: Reminder) => {
      const canNotify = !reminder.enabled || permission === 'granted' || await requestNotificationPermission() === 'granted'

      if (canNotify) {
        updateSettings({ reminder })
      }
    },
  }
}

export { useReminderSettings }

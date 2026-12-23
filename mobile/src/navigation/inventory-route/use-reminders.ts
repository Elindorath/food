import { useSettings } from '@/account/settings'
import { requestNotificationPermission, useNotificationPermission } from '@/reminders/notification-permission'
import { useReminderPromptAnswer } from '@/reminders/reminder-prompt-answer'

/**
 * The reminders as set in the account; « Recevoir un rappel ? » is offered once, while the system has not asked for the
 * notifications.
 */
const useReminders = () => {
  const { settings } = useSettings()
  const permission = useNotificationPermission()
  const prompt = useReminderPromptAnswer()

  return {
    isDisabled: permission === 'denied' || (permission === 'undetermined' && prompt.isAnswered),
    isUnasked: permission === 'undetermined' && !prompt.isAnswered,
    reminder: settings.reminder,
    enable: () => {
      prompt.answer()
      void requestNotificationPermission()
    },
    postpone: () => {
      prompt.answer()
    },
  }
}

export { useReminders }

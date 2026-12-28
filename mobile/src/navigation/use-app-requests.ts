import { useExpiryReminders } from '@/reminders/use-expiry-reminders'

import { useSignInRequest } from './use-sign-in-request'

import type { RootStackScreenProps } from './types'

/** What opens a screen without the user asking for it in the app: a touched reminder, or the API that wants a session. */
export const useAppRequests = (navigation: RootStackScreenProps<'tabs'>['navigation']) => {
  useExpiryReminders(navigation)
  useSignInRequest(navigation)
}

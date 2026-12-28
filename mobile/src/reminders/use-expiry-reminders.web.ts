import type { NavigationProp } from '@react-navigation/native'

import type { RootStackParameterList } from '@/navigation/types'

/** A browser cannot schedule a notification: it shows no expiry reminder. */
const useExpiryReminders: (navigation: NavigationProp<RootStackParameterList>) => void = () => {
  // Nothing to schedule.
}

export { useExpiryReminders }

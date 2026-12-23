import { DEFAULT_ACTION_IDENTIFIER } from 'expo-notifications'

import type { NotificationResponse } from 'expo-notifications'

type ResponseStub = {
  actionIdentifier?: string;
  categoryIdentifier?: string | null;
  payload?: { [key: string]: unknown; };
}

/** The response to a notification, by default a touch on an expiry reminder without data. */
const notificationResponse = ({ actionIdentifier = DEFAULT_ACTION_IDENTIFIER, categoryIdentifier = 'expiry', payload = {} }: ResponseStub): NotificationResponse => {
  return {
    actionIdentifier,
    notification: {
      date: 0,
      request: {
        identifier: 'reminder',
        content: {
          categoryIdentifier,
          launchImageName: null,
          threadIdentifier: null,
          attachments: [],
          badge: null,
          body: null,
          // eslint-disable-next-line id-denylist -- The field of expo-notifications' content
          data: payload,
          image: null,
          sound: null,
          subtitle: null,
          title: 'À consommer bientôt',
        },
        trigger: null,
      },
    },
  }
}

export { notificationResponse }

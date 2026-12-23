import { i18n } from '@lingui/core'
import { cancelAllScheduledNotificationsAsync, SchedulableTriggerInputTypes, scheduleNotificationAsync } from 'expo-notifications'
import { describe, expect, it } from 'vitest'

import { openingOf, scheduleExpiryReminders } from './expiry-notifications'
import { notificationResponse } from './notification-response-stub'


const CREAM = { ingredientId: 'cream', name: 'Crème fraîche' }

describe('expiry notifications', () => {
  describe(scheduleExpiryReminders, () => {
    it('should replace the scheduled notifications with one per summary, its ingredients searched with when touched', async () => {
      expect.assertions(2)

      const ingredients = Array.from({ length: 22 }, (_, index) => {
        return { ingredientId: `ingredient-${index}`, name: `Ingrédient ${index}` }
      })

      await scheduleExpiryReminders(i18n, [{ at: Temporal.PlainDateTime.from('2026-11-10T17:00'), ingredients }])

      expect(cancelAllScheduledNotificationsAsync).toHaveBeenCalledExactlyOnceWith()
      expect(scheduleNotificationAsync).toHaveBeenCalledExactlyOnceWith({
        content: {
          categoryIdentifier: 'expiry',
          body: 'Ingrédient 0, ingrédient 1 et 20 autres',
          // eslint-disable-next-line id-denylist -- The field of expo-notifications' content
          data: { ingredients: ingredients.slice(0, 20) },
          title: 'À consommer bientôt',
        },
        trigger: {
          channelId: 'reminders',
          date: Temporal.PlainDateTime.from('2026-11-10T17:00').toZonedDateTime(Temporal.Now.timeZoneId()).epochMilliseconds,
          type: SchedulableTriggerInputTypes.DATE,
        },
      })
    })

    it('should only cancel without any summary', async () => {
      expect.assertions(2)

      await scheduleExpiryReminders(i18n, [])

      expect(cancelAllScheduledNotificationsAsync).toHaveBeenCalledExactlyOnceWith()
      expect(scheduleNotificationAsync).not.toHaveBeenCalled()
    })
  })

  describe(openingOf, () => {
    it('should open Search on the ingredients of a touched reminder, and the stock from its action', () => {
      expect(openingOf(notificationResponse({ payload: { ingredients: [CREAM] } }))).toStrictEqual({ ingredients: [CREAM], screen: 'search' })
      expect(openingOf(notificationResponse({ actionIdentifier: 'openStock', payload: { ingredients: [CREAM] } }))).toStrictEqual({ screen: 'inventory' })
    })

    it('should open nothing for another notification, a dismissal or a reminder without ingredients', () => {
      expect(openingOf(notificationResponse({ categoryIdentifier: null, payload: { ingredients: [CREAM] } }))).toBeUndefined()
      expect(openingOf(notificationResponse({ actionIdentifier: 'expo.modules.notifications.actions.DISMISS', payload: { ingredients: [CREAM] } }))).toBeUndefined()
      expect(openingOf(notificationResponse({ payload: { ingredients: [] } }))).toBeUndefined()
    })
  })
})

import { msg } from '@lingui/core/macro'
import {
  AndroidImportance,
  cancelAllScheduledNotificationsAsync,
  DEFAULT_ACTION_IDENTIFIER,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
} from 'expo-notifications'
import * as z from 'zod'

import { formatReminderIngredients } from './expiry-reminders'

import type { I18n } from '@lingui/core'
import type { NotificationResponse } from 'expo-notifications'

import type { ExpiryReminder, ReminderIngredient } from './expiry-reminders'

/** What a notification opens: the stock, or Search on its ingredients. */
type ExpiryOpening = { ingredients: ReminderIngredient[]; screen: 'search'; } | { screen: 'inventory'; }

const CATEGORY = 'expiry'
const CHANNEL = 'reminders'
const OPEN_STOCK = 'openStock'

// The most ingredients Search takes.
const MAX_SEARCHED = 20

const ingredientSchema = z.object({ ingredientId: z.string(), name: z.string() })
const payloadSchema = z.object({ ingredients: z.tuple([ingredientSchema], ingredientSchema) })

// Replacements run one after the other, so the last one wins.
const queue: { last?: Promise<unknown>; } = {}

/** What the response to an expiry reminder opens; undefined for another notification, or a dismissal. */
const openingOf = ({ actionIdentifier, notification }: NotificationResponse): ExpiryOpening | undefined => {
  if (notification.request.content.categoryIdentifier !== CATEGORY) {
    return undefined
  }

  if (actionIdentifier === OPEN_STOCK) {
    return { screen: 'inventory' }
  }

  const payload = payloadSchema.safeParse(notification.request.content.data)

  return (actionIdentifier === DEFAULT_ACTION_IDENTIFIER && payload.success) ? { ingredients: payload.data.ingredients, screen: 'search' } : undefined
}

const replaceAfter = async (previous: Promise<unknown> | undefined, i18n: I18n, reminders: ExpiryReminder[]) => {
  try {
    await previous
  } catch {
    // This replacement takes the place of the one that failed.
  }

  await replaceReminders(i18n, reminders)
}

const replaceReminders = async (i18n: I18n, reminders: ExpiryReminder[]) => {
  await cancelAllScheduledNotificationsAsync()

  if (reminders.length === 0) {
    return
  }

  await setNotificationChannelAsync(CHANNEL, { name: i18n._(msg`Rappels`), importance: AndroidImportance.DEFAULT })
  await setNotificationCategoryAsync(CATEGORY, [
    { identifier: OPEN_STOCK, buttonTitle: i18n._(msg`Ouvrir le stock`), options: { opensAppToForeground: true } },
  ])
  await Promise.all(reminders.map(async ({ at, ingredients }) => {
    return scheduleNotificationAsync({
      content: {
        categoryIdentifier: CATEGORY,
        body: formatReminderIngredients(i18n, ingredients),
        // eslint-disable-next-line id-denylist -- The field expo-notifications hands back with the response
        data: { ingredients: ingredients.slice(0, MAX_SEARCHED) },
        title: i18n._(msg`À consommer bientôt`),
      },
      trigger: {
        channelId: CHANNEL,
        date: at.toZonedDateTime(Temporal.Now.timeZoneId()).epochMilliseconds,
        type: SchedulableTriggerInputTypes.DATE,
      },
    })
  }))
}

/** Replaces every scheduled notification with `reminders`. */
const scheduleExpiryReminders = async (i18n: I18n, reminders: ExpiryReminder[]) => {
  const current = replaceAfter(queue.last, i18n, reminders)

  queue.last = current
  await current
}

export { openingOf, scheduleExpiryReminders }
export type { ExpiryOpening }

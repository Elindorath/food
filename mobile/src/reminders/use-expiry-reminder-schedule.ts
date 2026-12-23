import { useLingui } from '@lingui/react/macro'
import { useEffect, useMemo, useState } from 'react'
import { AppState } from 'react-native'

import { useSettings } from '@/account/settings'
import { useStock } from '@/services/api/use-stock'

import { scheduleExpiryReminders } from './expiry-notifications'
import { expiryReminders } from './expiry-reminders'
import { useNotificationPermission } from './notification-permission'

import type { Reminder } from '@/account/settings'
import type { StockItem } from '@/components/stock/stock'

// What is scheduled, so an unchanged plan is not scheduled again.
const scheduled: { plan?: string; } = {}

/** The reminders of the stock; undefined until it is read. */
const remindersOf = (stock: StockItem[] | undefined, reminder: Reminder, now: Temporal.PlainDateTime) => {
  return stock === undefined ? undefined : expiryReminders(stock, reminder, now)
}

/**
 * Keeps the expiry reminders scheduled from the stock and the account: again when either changes, or the app comes back.
 * Nothing changes until the permission and the stock are known.
 */
const useExpiryReminderSchedule = () => {
  const { i18n } = useLingui()
  const { settings } = useSettings()
  const permission = useNotificationPermission()
  const isOn = settings.reminder.enabled && permission === 'granted'
  const stock = useStock({ enabled: isOn })
  const now = useNowWhenActive()
  const reminders = useMemo(() => {
    return isOn ? remindersOf(stock.data, settings.reminder, now) : []
  }, [isOn, now, settings.reminder, stock.data])
  const plan = reminders === undefined ? undefined : JSON.stringify({ locale: i18n.locale, reminders })

  useEffect(() => {
    if (permission === undefined || reminders === undefined || plan === scheduled.plan) {
      return
    }

    scheduled.plan = plan
    void scheduleExpiryReminders(i18n, reminders)
  }, [i18n, permission, plan, reminders])
}

/** The time, read again each time the app comes back. */
const useNowWhenActive = () => {
  const [now, setNow] = useState(() => {
    return Temporal.Now.plainDateTimeISO()
  })

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(Temporal.Now.plainDateTimeISO())
      }
    })

    return () => {
      subscription.remove()
    }
  }, [])

  return now
}

export { useExpiryReminderSchedule }

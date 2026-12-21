import { boolean, integer, uuid } from 'drizzle-orm/pg-core'
import { plainDate, plainTime, timeZoneId } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gte } from 'drizzle-pg-dialect/comparison/comparison'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { withDefault } from './column-helpers/with-default.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgExtensionTable } from './table-kinds/extension.ts'
import { checkName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

const DEFAULT_REMINDER_LEAD_DAYS = 3

const [userSettingsTable, userSettingsTriggers] = pgExtensionTable(
  'user_settings',
  {
    userId: uuid('user_id').notNull(),
    expiryRemindersEnabled: boolean('expiry_reminders_enabled').notNull().default(false),
    remindersPromptedAt: buildTimestamp('reminders_prompted_at'),
    reminderLeadDays: withDefault(integer('reminder_lead_days').notNull(), DEFAULT_REMINDER_LEAD_DAYS),
    reminderTime: withDefault(plainTime('reminder_time').notNull(), Temporal.PlainTime.from('17:00')),
    // Time zone in which reminderTime is expressed.
    timeZone: timeZoneId('time_zone').notNull().default('Europe/Paris'),
    // Meals planned up to this date feed the shopping list.
    shoppingHorizon: plainDate('shopping_horizon').notNull(),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.reminderLeadDays), gte(table.reminderLeadDays, 0))]
    },
    parent: (table) => {
      return { column: table.userId, references: userTable.id }
    },
  },
)

export {
  userSettingsTable,
  userSettingsTriggers,
}

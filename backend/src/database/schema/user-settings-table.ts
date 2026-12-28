import { boolean, integer, pgEnum, text, uuid } from 'drizzle-orm/pg-core'
import { plainDate, plainTime, timeZoneId } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gte } from 'drizzle-pg-dialect/comparison/comparison'

import { DEFAULT_CLIMATE_ZONE_CODE } from '../default-climate-zone-code.ts'

import { climateZoneTable } from './climate-zone-table.ts'
import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { withDefault } from './column-helpers/with-default.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgExtensionTable } from './table-kinds/extension.ts'
import { checkName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

const DEFAULT_REMINDER_LEAD_DAYS = 3

const seasonMatchEnum = pgEnum('season_match', ['IN_SEASON', 'NOT_OUT_OF_SEASON'])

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
    // Meals planned up to this date feed the shopping list. Null until the user chooses it.
    shoppingHorizon: plainDate('shopping_horizon'),
    // Zone whose seasons apply to the recipe searches.
    climateZoneCode: withDefault(text('climate_zone_code').notNull(), DEFAULT_CLIMATE_ZONE_CODE),
    // Season filter a recipe search starts from; null for none.
    seasonMatch: seasonMatchEnum('season_match'),
    // Client time of the last change of the two columns above, the latest one wins; null before the first change.
    searchPreferencesChangedAt: buildTimestamp('search_preferences_changed_at'),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.reminderLeadDays), gte(table.reminderLeadDays, 0))]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.climateZoneCode], onDelete: 'no action', references: [climateZoneTable.code] }]
    },
    parent: (table) => {
      return { column: table.userId, references: userTable.id }
    },
  },
)

export {
  seasonMatchEnum,
  userSettingsTable,
  userSettingsTriggers,
}

import { instant } from 'drizzle-pg-dialect/columns/temporalColumns'

export function buildTimestamp(columnName: string, config?: Parameters<typeof instant>[1]) {
  return instant(columnName, config)
}

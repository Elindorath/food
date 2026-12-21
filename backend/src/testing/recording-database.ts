import { drizzle } from 'drizzle-orm/node-postgres'
import { vi } from 'vitest'

import { FakeClient } from './fake-client.ts'

// A database that records the SQL of each query and returns no row.
const createRecordingDatabase = () => {
  const queries: Array<{ text: string; values: unknown[]; }> = []
  const database = drizzle({
    casing: 'snake_case',
    client: new FakeClient(vi.fn<(sql: string) => Promise<unknown[][]>>().mockResolvedValue([])),
    // Called by drizzle with the SQL and the values of each query, before sending it to the client.
    logger: {
      logQuery: (text, values) => {
        queries.push({ text, values })
      },
    },
  })

  return { database, queries }
}

export { createRecordingDatabase }

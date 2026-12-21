import { Client } from 'pg'

import type { QueryArrayResult, QueryConfig } from 'pg'

// A node-postgres client that never connects: each query returns the rows `answer` gives for its SQL.
class FakeClient extends Client {

  readonly #answer: (sql: string) => Promise<unknown[][]>

  public constructor(answer: (sql: string) => Promise<unknown[][]>) {
    super()
    this.#answer = answer
  }

  public override async query(config: string | QueryConfig): Promise<QueryArrayResult> {
    const rows = await this.#answer(typeof config === 'string' ? config : config.text)

    return { command: '', fields: [], oid: 0, rowCount: null, rows }
  }

}

export { FakeClient }

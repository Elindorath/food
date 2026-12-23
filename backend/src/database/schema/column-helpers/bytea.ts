import { customType } from 'drizzle-orm/pg-core'

import type { Buffer } from 'node:buffer'

// Bytes, read and written by `pg` as a `Buffer`.
// eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
const bytea = customType<{ data: Buffer; }>({
  dataType: () => {
    return 'bytea'
  },
})

export {
  bytea,
}

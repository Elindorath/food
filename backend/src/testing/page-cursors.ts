import { randomBytes } from 'node:crypto'

import { ConfigService } from '@nestjs/config'

import { PageCursors } from '../common/api/page-cursors.ts'

const KEY_LENGTH = 32

// `PageCursors` with a random key, returned to decode the cursors it writes.
const createPageCursors = () => {
  const keys = [new Uint8Array(randomBytes(KEY_LENGTH))]

  return { keys, pageCursors: new PageCursors(new ConfigService({ api: { cursorKeys: keys } })) }
}

export { createPageCursors }

import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import type { Config } from '../../config/config.ts'
import { ProblemException } from '../../problems/problem.ts'

import { decodeCursor, encodeCursor } from './cursor.ts'

import type * as z from 'zod'

@Injectable()
class PageCursors {

  private readonly keys: [Uint8Array, ...Uint8Array[]]

  public constructor(configService: ConfigService<Config, true>) {
    const [encryptionKey, ...decryptionKeys] = configService.get('api.cursorKeys', { infer: true })

    if (encryptionKey === undefined) {
      throw new Error('API_CURSOR_KEYS is required to paginate')
    }

    this.keys = [encryptionKey, ...decryptionKeys]
  }

  // `rows` holds one row more than the page when a next page exists.
  public page<Row>(rows: Row[], limit: number, positionOf: (row: Row) => unknown) {
    const items = rows.slice(0, limit)
    const lastItem = items.at(-1)
    const hasNextPage = rows.length > limit

    return {
      items,
      nextCursor: (lastItem !== undefined && hasNextPage) ? encodeCursor(positionOf(lastItem), this.keys) : null,
    }
  }

  // The position a cursor holds; a cursor without a position of `schema` is refused on the `cursor` parameter.
  public read<Position>(cursor: string | undefined, schema: z.ZodType<Position>) {
    const result = cursor === undefined ? undefined : schema.safeParse(decodeCursor(cursor, this.keys))

    if (result?.success === false) {
      throw new ProblemException('validation-failed', { errors: [{ detail: 'Invalid cursor', parameter: 'cursor' }] })
    }

    return result?.data
  }

}

export { PageCursors }

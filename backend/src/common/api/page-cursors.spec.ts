import { randomBytes } from 'node:crypto'

import { ConfigService } from '@nestjs/config'
import { assert, describe, expect, it } from 'vitest'
import * as z from 'zod'

import { ProblemException } from '../../problems/problem.ts'

import { decodeCursor, encodeCursor } from './cursor.ts'
import { PageCursors } from './page-cursors.ts'

const KEY_LENGTH = 32
const positionSchema = z.object({ lastId: z.string() })

const createPageCursors = (keys = [new Uint8Array(randomBytes(KEY_LENGTH))]) => {
  return { keys, pageCursors: new PageCursors(new ConfigService({ api: { cursorKeys: keys } })) }
}

const refusalOf = (read: () => unknown) => {
  try {
    read()
  } catch (error) {
    return error
  }

  return undefined
}

describe(PageCursors, () => {
  it('should not start without a cursor key', () => {
    expect(() => {
      return createPageCursors([])
    }).toThrow('API_CURSOR_KEYS')
  })

  it('should read no position without cursor', () => {
    const { pageCursors } = createPageCursors()

    expect(pageCursors.read(undefined, positionSchema)).toBeUndefined()
  })

  it('should read back the position of the cursor it wrote', () => {
    const { pageCursors } = createPageCursors()
    const { nextCursor } = pageCursors.page(['a', 'b'], 1, (row) => {
      return { lastId: row }
    })

    expect(pageCursors.read(nextCursor ?? '', positionSchema)).toStrictEqual({ lastId: 'a' })
  })

  it.for([
    { name: 'an undecipherable cursor', cursor: 'abc' },
    { name: 'a cursor of another key', cursor: encodeCursor({ lastId: 'a' }, [new Uint8Array(KEY_LENGTH)]) },
    { name: 'a cursor without a position of the schema', cursor: undefined },
  ])('should refuse $name on the cursor parameter', ({ cursor }) => {
    const { keys, pageCursors } = createPageCursors()
    const error = refusalOf(() => {
      return pageCursors.read(cursor ?? encodeCursor({ lastId: 1 }, [keys[0] ?? new Uint8Array()]), positionSchema)
    })

    assert.instanceOf(error, ProblemException)

    expect(error.toProblem()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'cursor' }] })
  })

  it('should keep the page and write the position of its last row when a next page exists', () => {
    const { keys, pageCursors } = createPageCursors()
    const page = pageCursors.page(['a', 'b', 'c'], 2, (row) => {
      return { lastId: row }
    })

    expect(page.items).toStrictEqual(['a', 'b'])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ lastId: 'b' })
  })

  it('should have no cursor on the last page', () => {
    const { pageCursors } = createPageCursors()

    expect(pageCursors.page(['a', 'b'], 2, (row) => {
      return { lastId: row }
    })).toStrictEqual({ items: ['a', 'b'], nextCursor: null })
  })
})

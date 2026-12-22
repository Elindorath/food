import { assert, describe, expect, it, vi } from 'vitest'

import { decodeCursor, encodeCursor } from '../common/api/cursor.ts'
import { PageCursors } from '../common/api/page-cursors.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { compileService } from '../testing/compile-service.ts'
import { createPageCursors } from '../testing/page-cursors.ts'
import { rejectionOf } from '../testing/rejection-of.ts'

import { IngredientsRepository } from './ingredients.repository.ts'
import { IngredientsService } from './ingredients.service.ts'

import type { AsyncReturnType } from 'type-fest'

import type { CreateIngredient } from './ingredient-schema.ts'

const rows = [
  { id: '019b0f7e-0000-7000-8000-00000000000a', name: 'Sea salt', defaultAisleCode: 'spices', defaultUnitCode: 'g', isPrefix: true },
  { id: '019b0f7e-0000-7000-8000-00000000000b', name: 'Parsley', defaultAisleCode: 'spices', defaultUnitCode: 'g', isPrefix: false },
]

const CREATOR = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000000c1' }
const OTHER_USER = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000000c2' }
const NEW_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const EXISTING_ID = '019b0f7e-0000-7000-8000-0000000000d2'

const input: CreateIngredient = { id: NEW_ID, name: 'Cherry tomatoes', defaultAisleCode: 'produce', defaultUnitCode: 'piece', measures: ['MASS', 'COUNT'] }

type IngredientRow = NonNullable<AsyncReturnType<IngredientsRepository['findById']>>

const existing: IngredientRow = { createdByUserId: null, id: EXISTING_ID, name: 'Tomato', defaultAisleCode: 'produce', defaultUnitCode: 'g', unitCodes: ['g', 'kg'] }

type ServiceOptions = {
  // What `findById` reads for each id.
  byId?: { [id: string]: IngredientRow; };
  // What `findIdByName` reads.
  idByName?: string;
  // What `insertIfAbsent` returns: none when the id or the name was taken.
  insertedId?: string | undefined;
  usable?: { isUsableAisle: boolean; unitCodes: string[]; };
}

const createService = async (options: ServiceOptions = {}) => {
  const { byId = {}, idByName, usable = { isUsableAisle: true, unitCodes: ['g', 'kg', 'pinch', 'piece'] } } = options
  const repository = {
    findById: vi.fn<IngredientsRepository['findById']>(async (id) => {
      return byId[id]
    }),
    findIdByName: vi.fn<IngredientsRepository['findIdByName']>().mockResolvedValue(idByName),
    findUnitCodes: vi.fn<IngredientsRepository['findUnitCodes']>().mockResolvedValue(new Map([[rows[0]?.id ?? '', ['g', 'pinch']]])),
    findUsableReferences: vi.fn<IngredientsRepository['findUsableReferences']>().mockResolvedValue(usable),
    insertIfAbsent: vi.fn<IngredientsRepository['insertIfAbsent']>().mockResolvedValue('insertedId' in options ? options.insertedId : NEW_ID),
    insertUnits: vi.fn<IngredientsRepository['insertUnits']>().mockResolvedValue(undefined),
    search: vi.fn<IngredientsRepository['search']>().mockResolvedValue(rows),
  }
  const { keys, pageCursors } = createPageCursors()
  const transactions = createTransactions()

  const service = await compileService(IngredientsService, [
    { provide: IngredientsRepository, useValue: repository },
    { provide: PageCursors, useValue: pageCursors },
    { provide: Transactions, useValue: transactions },
  ])

  return { keys, repository, search: repository.search, service, transactions }
}

// Runs the work in no transaction: `Transactions` has its own tests.
const createTransactions = () => {
  return {
    read: vi.fn<Transactions['read']>(async (work) => {
      return work()
    }),
    write: vi.fn<Transactions['write']>(async (_principal, work) => {
      return work()
    }),
  }
}

describe(IngredientsService, () => {
  it('should search every ingredient without text', async () => {
    expect.assertions(1)

    const { search, service } = await createService()

    await service.search({ limit: 20 })

    expect(search.mock.calls).toStrictEqual([[{ ids: undefined, text: '' }, { after: undefined, limit: 21 }]])
  })

  it('should answer the ingredients without their position, and resume after the last one for the same text', async () => {
    expect.assertions(3)

    const { keys, search, service } = await createService()
    const page = await service.search({ limit: 1, q: 'se' })

    expect(page.items).toStrictEqual([{ id: rows[0]?.id, name: 'Sea salt', defaultAisleCode: 'spices', defaultUnitCode: 'g', unitCodes: ['g', 'pinch'] }])
    expect(decodeCursor(page.nextCursor ?? '', keys)).toStrictEqual({ id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' })

    await service.search({ cursor: page.nextCursor ?? '', limit: 1, q: 'se' })

    expect(search.mock.calls[1]).toStrictEqual([{ ids: undefined, text: 'se' }, { after: { id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' }, limit: 2 }])
  })

  it('should refuse the cursor of another search', async () => {
    expect.assertions(1)

    const { keys, service } = await createService()
    const cursor = encodeCursor({ id: rows[0]?.id, name: 'Sea salt', ids: '', isPrefix: true, q: 'se' }, [keys[0] ?? new Uint8Array()])

    await expect(service.search({ cursor, limit: 1, q: 'sea' })).rejects.toBeInstanceOf(ProblemException)
  })

  it('should resume for the same ids in any order, and refuse the cursor of other ids', async () => {
    expect.assertions(2)

    const [first = '', second = ''] = rows.map((row) => {
      return row.id
    })
    const { search, service } = await createService()
    const page = await service.search({ ids: [first, second], limit: 1 })

    await service.search({ cursor: page.nextCursor ?? '', ids: [second, first, first], limit: 1 })

    expect(search.mock.calls[1]?.[1].after).toMatchObject({ id: first })
    await expect(service.search({ cursor: page.nextCursor ?? '', ids: [first], limit: 1 })).rejects.toBeInstanceOf(ProblemException)
  })

  describe('create', () => {
    it('should create the ingredient with every unit of its measures, in a write of its creator', async () => {
      expect.assertions(4)

      const { repository, service, transactions } = await createService()

      await expect(service.create(CREATOR, input)).resolves.toStrictEqual({
        created: true,
        ingredient: { id: NEW_ID, name: 'Cherry tomatoes', defaultAisleCode: 'produce', defaultUnitCode: 'piece', unitCodes: ['g', 'kg', 'pinch', 'piece'] },
      })
      expect(repository.insertIfAbsent.mock.calls).toStrictEqual([[{ createdByUserId: CREATOR.userId, id: NEW_ID, name: 'Cherry tomatoes', defaultAisleCode: 'produce', defaultUnitCode: 'piece' }]])
      expect(repository.insertUnits.mock.calls).toStrictEqual([[NEW_ID, ['g', 'kg', 'pinch', 'piece']]])
      expect(transactions.write.mock.calls[0]?.[0]).toBe(CREATOR)
    })

    it('should return the ingredient as it is now when its creator sends its id again', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ byId: { [NEW_ID]: { ...existing, createdByUserId: CREATOR.userId, id: NEW_ID } } })

      await expect(service.create(CREATOR, input)).resolves.toStrictEqual({
        created: false,
        ingredient: { id: NEW_ID, name: 'Tomato', defaultAisleCode: 'produce', defaultUnitCode: 'g', unitCodes: ['g', 'kg'] },
      })
      expect(repository.insertIfAbsent).not.toHaveBeenCalled()
    })

    it('should refuse an id taken by the ingredient of another user', async () => {
      expect.assertions(1)

      const { service } = await createService({ byId: { [NEW_ID]: { ...existing, createdByUserId: CREATOR.userId, id: NEW_ID } } })

      await expect(service.create(OTHER_USER, input)).rejects.toThrow(new ProblemException('id-conflict'))
    })

    it('should return, not created, the ingredient that already has the name', async () => {
      expect.assertions(3)

      const { repository, service } = await createService({ byId: { [EXISTING_ID]: existing }, idByName: EXISTING_ID })

      await expect(service.create(CREATOR, { ...input, name: 'TOMATO' })).resolves.toStrictEqual({
        created: false,
        ingredient: { id: EXISTING_ID, name: 'Tomato', defaultAisleCode: 'produce', defaultUnitCode: 'g', unitCodes: ['g', 'kg'] },
      })
      expect(repository.findIdByName.mock.calls).toStrictEqual([['TOMATO']])
      expect(repository.insertIfAbsent).not.toHaveBeenCalled()
    })

    it('should point at an unknown aisle and a default unit outside the measures, and insert nothing', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ usable: { isUsableAisle: false, unitCodes: ['g', 'kg'] } })

      const error = await rejectionOf(service.create(CREATOR, input))

      assert.instanceOf(error, ProblemException)

      expect(error.toProblem()).toMatchObject({
        code: 'validation-failed',
        errors: [{ detail: 'Unknown aisle', pointer: '/defaultAisleCode' }, { detail: 'Not a unit of the measures', pointer: '/defaultUnitCode' }],
      })
      expect(repository.insertIfAbsent).not.toHaveBeenCalled()
    })

    it('should return the ingredient that took the name while this one was inserted', async () => {
      expect.assertions(2)

      const { repository, service } = await createService({ insertedId: undefined })

      repository.findIdByName.mockResolvedValueOnce(undefined).mockResolvedValueOnce(EXISTING_ID)
      repository.findById.mockImplementation(async (id) => {
        return id === EXISTING_ID ? existing : undefined
      })

      await expect(service.create(CREATOR, input)).resolves.toMatchObject({ created: false, ingredient: { id: EXISTING_ID } })
      expect(repository.insertUnits).not.toHaveBeenCalled()
    })
  })
})

import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { AisleKindsController } from './aisle-kinds.controller.ts'
import { AisleKindsService } from './aisle-kinds.service.ts'

const aisleKind = { code: 'dairy', defaultStorageLocationCode: 'fridge', label: 'Dairy', rank: 20 }
const calls: unknown[][] = []
const aisleKindsService = {
  list: (...parameters: unknown[]) => {
    calls.push(parameters)

    return { items: [{ ...aisleKind, retiredAt: null }], nextCursor: null }
  },
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(AisleKindsController, [{ provide: AisleKindsService, useValue: aisleKindsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /aisle-kinds', () => {
  it('should list the aisle kinds with the pagination read from the query, and only the fields of AisleKindPage', async ({ app }) => {
    expect.assertions(3)

    calls.length = 0

    const response = await app.inject({ method: 'GET', url: '/aisle-kinds?cursor=abc&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(calls).toStrictEqual([[{ cursor: 'abc', limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [aisleKind], nextCursor: null })
  })
})

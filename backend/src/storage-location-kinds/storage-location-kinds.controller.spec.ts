import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { StorageLocationKindsController } from './storage-location-kinds.controller.ts'
import { StorageLocationKindsService } from './storage-location-kinds.service.ts'

const storageLocationKind = { code: 'fridge', label: 'Fridge', rank: 10 }
const calls: unknown[][] = []
const storageLocationKindsService = {
  list: (...parameters: unknown[]) => {
    calls.push(parameters)

    return { items: [{ ...storageLocationKind, retiredAt: null }], nextCursor: null }
  },
}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(StorageLocationKindsController, [{ provide: StorageLocationKindsService, useValue: storageLocationKindsService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('GET /storage-location-kinds', () => {
  it('should list the storage location kinds with the pagination read from the query, and only the fields of StorageLocationKindPage', async ({ app }) => {
    expect.assertions(3)

    calls.length = 0

    const response = await app.inject({ method: 'GET', url: '/storage-location-kinds?cursor=abc&limit=5' })

    expect(response.statusCode).toBe(200)
    expect(calls).toStrictEqual([[{ cursor: 'abc', limit: 5 }]])
    expect(response.json()).toStrictEqual({ items: [storageLocationKind], nextCursor: null })
  })
})

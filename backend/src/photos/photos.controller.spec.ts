import { Buffer } from 'node:buffer'

import { NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { createApiApp } from '../testing/create-api-app.ts'

import { PhotosController } from './photos.controller.ts'
import { PhotosService } from './photos.service.ts'

const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const JPEG = Buffer.from([0xFF, 0xD8, 0xFF, 0xD9])

const photosService = { findJpeg: vi.fn<PhotosService['findJpeg']>().mockResolvedValue(JPEG) }

// No development user: every route but the public ones refuses the request.
const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(PhotosController, [
    { provide: ConfigService, useValue: new ConfigService({ auth: {} }) },
    { provide: PhotosService, useValue: photosService },
  ])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(PhotosController, () => {
  it.for([
    { query: '', size: 'large' },
    { query: '?size=large', size: 'large' },
    { query: '?size=small', size: 'small' },
  ])('should answer the $size JPEG for "$query", without a session, for caches to keep', async ({ query, size }, { app }) => {
    expect.assertions(4)

    photosService.findJpeg.mockClear()

    const response = await app.inject({ method: 'GET', url: `/photos/${PHOTO_ID}${query}` })

    expect(response.statusCode).toBe(200)
    expect(response.rawPayload.equals(JPEG)).toBe(true)
    expect(response.headers).toMatchObject({ 'cache-control': 'public, max-age=31536000, immutable', 'content-type': 'image/jpeg' })
    expect(photosService.findJpeg.mock.calls).toStrictEqual([[PHOTO_ID, size]])
  })

  it('should answer a 404 no cache keeps for an unknown photo', async ({ app }) => {
    expect.assertions(2)

    photosService.findJpeg.mockRejectedValueOnce(new NotFoundException())

    const response = await app.inject({ method: 'GET', url: `/photos/${PHOTO_ID}` })

    expect(response.statusCode).toBe(404)
    expect(response.headers['cache-control']).toBe('no-store')
  })

  it('should refuse an unknown size', async ({ app }) => {
    expect.assertions(1)

    const response = await app.inject({ method: 'GET', url: `/photos/${PHOTO_ID}?size=huge` })

    expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'size' }] })
  })
})

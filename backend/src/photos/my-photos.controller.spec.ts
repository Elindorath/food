import { Buffer } from 'node:buffer'

import { describe, expect, it as baseIt, vi } from 'vitest'

import { MAX_JPEG_BYTES } from '../common/http/jpeg-parser.ts'
import { ProblemException } from '../problems/problem.ts'
import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { MyPhotosController } from './my-photos.controller.ts'
import { PhotosService } from './photos.service.ts'

const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000000d1'
const URL = `/me/photos/${PHOTO_ID}`

const photosService = { upload: vi.fn<PhotosService['upload']>().mockResolvedValue(undefined) }

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(MyPhotosController, [{ provide: PhotosService, useValue: photosService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(MyPhotosController, () => {
  it('should pass the bytes of the photo, more than the limit of other bodies, and answer no content', async ({ app }) => {
    expect.assertions(4)

    photosService.upload.mockClear()

    const photo = Buffer.alloc(MAX_JPEG_BYTES, 1)
    const response = await app.inject({ headers: { 'content-type': 'image/jpeg' }, method: 'PUT', payload: photo, url: URL })
    const [principal, id, received] = photosService.upload.mock.calls[0] ?? []

    expect(response.statusCode).toBe(204)
    expect(response.body).toBe('')
    expect({ id, principal }).toStrictEqual({ id: PHOTO_ID, principal: { sessionId: 'development', userId: DEVELOPMENT_USER_ID } })
    expect(received?.equals(photo)).toBe(true)
  })

  it.for([
    { case: 'a photo over the limit', contentType: 'image/jpeg', payload: Buffer.alloc(MAX_JPEG_BYTES + 1), status: 413 },
    { case: 'another image type', contentType: 'image/png', payload: Buffer.from('png'), status: 415 },
    { case: 'a JSON body', contentType: 'application/json', payload: Buffer.from('{}'), status: 415 },
  ])('should refuse $case with a $status', async ({ contentType, payload, status }, { app }) => {
    expect.assertions(2)

    photosService.upload.mockClear()

    const response = await app.inject({ headers: { 'content-type': contentType }, method: 'PUT', payload, url: URL })

    expect(response.json()).toMatchObject({ status, type: 'about:blank' })
    expect(photosService.upload).not.toHaveBeenCalled()
  })

  it('should refuse an id that is not a UUIDv7', async ({ app }) => {
    expect.assertions(1)

    const response = await app.inject({ headers: { 'content-type': 'image/jpeg' }, method: 'PUT', payload: Buffer.from('jpeg'), url: '/me/photos/019b0f7e-0000-4000-8000-0000000000d1' })

    expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'id' }] })
  })

  it('should answer the conflict of an id another user took', async ({ app }) => {
    expect.assertions(1)

    photosService.upload.mockRejectedValueOnce(new ProblemException('id-conflict'))

    const response = await app.inject({ headers: { 'content-type': 'image/jpeg' }, method: 'PUT', payload: Buffer.from('jpeg'), url: URL })

    expect(response.json()).toMatchObject({ code: 'id-conflict', status: 409 })
  })
})

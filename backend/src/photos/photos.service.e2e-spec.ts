import { Buffer } from 'node:buffer'

import { NotFoundException } from '@nestjs/common'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import sharp from 'sharp'
import { describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { userTable } from '../database/schema/user-table.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'
import { it } from '../testing/database-test.ts'

import { PhotosRepository } from './photos.repository.ts'
import { PhotosService } from './photos.service.ts'

const PRINCIPAL_A = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000a0071' }
const PRINCIPAL_B = { sessionId: 'session', userId: '019b0f7e-0000-7000-8000-0000000a0072' }
const PHOTO_ID = '019b0f7e-0000-7000-8000-0000000d0071'

const createJpeg = async (width: number) => {
  return sharp({ create: { background: 'orange', channels: 3, height: 100, width } }).jpeg()
    .toBuffer()
}

const createService = async (drizzleService: DrizzleService) => {
  const transactions = new Transactions(drizzleService)

  await drizzleService.database.insert(userTable).values(insertValues(userTable, [{ id: PRINCIPAL_A.userId }, { id: PRINCIPAL_B.userId }]))

  return new PhotosService(new PhotosRepository(drizzleService, transactions), transactions)
}

const widthOf = async (jpeg: Buffer) => {
  const { width } = await sharp(jpeg).metadata()

  return width
}

describe(PhotosService, () => {
  it('should keep the photo in both sizes, unchanged when its user sends the id again', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await createService(drizzleService)

    await service.upload(PRINCIPAL_A, PHOTO_ID, await createJpeg(2_000))
    await service.upload(PRINCIPAL_A, PHOTO_ID, await createJpeg(100))

    await expect(widthOf(await service.findJpeg(PHOTO_ID, 'large'))).resolves.toBe(1_600)
    await expect(widthOf(await service.findJpeg(PHOTO_ID, 'small'))).resolves.toBe(600)
  })

  it('should refuse the id of a photo another user sent', async ({ drizzleService }) => {
    expect.assertions(1)

    const service = await createService(drizzleService)

    await service.upload(PRINCIPAL_A, PHOTO_ID, await createJpeg(100))

    await expect(service.upload(PRINCIPAL_B, PHOTO_ID, await createJpeg(100))).rejects.toThrow(new ProblemException('id-conflict'))
  })

  it('should keep nothing of a file that is no JPEG', async ({ drizzleService }) => {
    expect.assertions(2)

    const service = await createService(drizzleService)

    await expect(service.upload(PRINCIPAL_A, PHOTO_ID, Buffer.from('not an image'))).rejects.toMatchObject({ members: { errors: [{ detail: 'Not a readable JPEG', pointer: '' }] } })
    await expect(service.findJpeg(PHOTO_ID, 'large')).rejects.toBeInstanceOf(NotFoundException)
  })
})

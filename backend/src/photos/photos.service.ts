import { Buffer } from 'node:buffer'

import { Injectable, NotFoundException } from '@nestjs/common'

import type { SessionPrincipal } from '../auth/sessions.ts'
import { Transactions } from '../database/transactions.ts'
import { ProblemException } from '../problems/problem.ts'

import { PhotosRepository } from './photos.repository.ts'
import { toPhotoSizes } from './photo-sizes.ts'

import type { PhotoSize } from './photo-url.ts'

@Injectable()
class PhotosService {

  public constructor(
    private readonly photosRepository: PhotosRepository,
    private readonly transactions: Transactions,
  ) {
    // Dependencies are parameter properties.
  }

  public async findJpeg(id: string, size: PhotoSize) {
    const jpeg = await this.photosRepository.findJpeg(id, size)

    if (jpeg === undefined) {
      throw new NotFoundException()
    }

    return jpeg
  }

  // Keeps the photo in its sizes. Sent again by the same user, it stays as it is.
  public async upload(principal: SessionPrincipal, id: string, photo: Buffer) {
    const sizes = await toPhotoSizes(photo)

    if (sizes === undefined) {
      throw new ProblemException('validation-failed', { errors: [{ detail: 'Not a readable JPEG', pointer: '' }] })
    }

    await this.transactions.write(principal, async () => {
      const isInserted = await this.photosRepository.insertIfAbsent({ createdByUserId: principal.userId, id, ...sizes })

      if (!isInserted && await this.photosRepository.findOwner(id) !== principal.userId) {
        throw new ProblemException('id-conflict')
      }
    })
  }

}

export { PhotosService }

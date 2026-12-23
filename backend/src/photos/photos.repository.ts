import { Injectable } from '@nestjs/common'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
import { queryCondition } from 'drizzle-pg-dialect/query-condition/query-condition'
import { conflictDoNothing, insertValues } from 'drizzle-pg-dialect/row-values/row-values'

import { DrizzleService } from '../database/drizzle.service.ts'
import { photoTable } from '../database/schema/photo-table.ts'
import { Transactions } from '../database/transactions.ts'

import type { PhotoSize } from './photo-url.ts'

type NewPhoto = Pick<typeof photoTable.$inferSelect, 'createdByUserId' | 'id' | 'large' | 'small'>

@Injectable()
class PhotosRepository {

  public constructor(private readonly drizzleService: DrizzleService, private readonly transactions: Transactions) {
    // Dependencies are parameter properties.
  }

  // The JPEG of a photo in one size, the other left unread.
  public async findJpeg(id: string, size: PhotoSize) {
    const [row] = await this.drizzleService.database
      .select({ jpeg: photoTable[size] })
      .from(photoTable)
      .where(queryCondition(eq(photoTable.id, id)))

    return row?.jpeg
  }

  // Who sent a photo.
  public async findOwner(id: string) {
    const [row] = await this.transactions.current
      .select({ userId: photoTable.createdByUserId })
      .from(photoTable)
      .where(queryCondition(eq(photoTable.id, id)))

    return row?.userId
  }

  // Whether the photo was inserted: not when a photo already has its id.
  public async insertIfAbsent(photo: NewPhoto) {
    const rows = await this.transactions.current
      .insert(photoTable)
      .values(insertValues(photoTable, photo))
      .onConflictDoNothing(conflictDoNothing(photoTable, { target: photoTable.id }))
      .returning({ id: photoTable.id })

    return rows.length > 0
  }

}

export { PhotosRepository }

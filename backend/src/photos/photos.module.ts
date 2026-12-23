import { Module } from '@nestjs/common'

import { DrizzleModule } from '../database/drizzle.module.ts'

import { MyPhotosController } from './my-photos.controller.ts'
import { PhotosController } from './photos.controller.ts'
import { PhotosRepository } from './photos.repository.ts'
import { PhotosService } from './photos.service.ts'

@Module({
  imports: [DrizzleModule],
  controllers: [MyPhotosController, PhotosController],
  providers: [PhotosRepository, PhotosService],
})
export class PhotosModule {}

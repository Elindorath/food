import { Controller, Get, HttpStatus, Param, Query, Res } from '@nestjs/common'
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { publicRoute } from '../auth/public-route.ts'
import { JPEG_MEDIA_TYPE } from '../common/http/jpeg-parser.ts'
import { validationProblemSchema } from '../problems/problem.ts'

import { PhotosService } from './photos.service.ts'
import { photoParametersSchema, photoQuerySchema } from './photo-schema.ts'

import type { FastifyReply } from 'fastify'

import type { PhotoParameters, PhotoQuery } from './photo-schema.ts'

// A photo never changes: a year, the longest time caches keep a response.
const IMMUTABLE = 'public, max-age=31536000, immutable'

@Controller('photos')
@ApiTags('photos')
class PhotosController {

  public constructor(private readonly photosService: PhotosService) {
    // Dependencies are parameter properties.
  }

  // Public: an image view sends no access token. The random part of its id keeps a photo from being guessed.
  @Get(':id')
  @ApiOperation({ operationId: 'getPhoto', security: [], summary: 'Get a photo, without a session' })
  @ApiResponse({ content: { [JPEG_MEDIA_TYPE]: { schema: { format: 'binary', type: 'string' } } }, description: 'The photo', status: HttpStatus.OK })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  @publicRoute()
  public async get(
    @Param({ schema: photoParametersSchema }) { id }: PhotoParameters,
    @Query({ schema: photoQuerySchema }) { size }: PhotoQuery,
    @Res() reply: FastifyReply,
  ) {
    const jpeg = await this.photosService.findJpeg(id, size)

    await reply.header('Cache-Control', IMMUTABLE)
      .type(JPEG_MEDIA_TYPE)
      .send(jpeg)
  }

}

export { PhotosController }

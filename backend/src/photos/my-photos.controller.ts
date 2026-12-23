import { Buffer } from 'node:buffer'

import { Body, Controller, HttpCode, HttpStatus, Param, Put, UnsupportedMediaTypeException } from '@nestjs/common'
import { ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger'

import { currentPrincipal } from '../auth/current-principal.ts'
import type { SessionPrincipal } from '../auth/sessions.ts'
import { JPEG_MEDIA_TYPE } from '../common/http/jpeg-parser.ts'
import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'

import { PhotosService } from './photos.service.ts'
import { uploadParametersSchema } from './photo-schema.ts'

import type { UploadParameters } from './photo-schema.ts'

const uploadPhotoProblemSchema = createProblemSchema('UploadPhotoProblem', ['id-conflict'])

@Controller('me/photos')
@ApiTags('photos')
class MyPhotosController {

  public constructor(private readonly photosService: PhotosService) {
    // Dependencies are parameter properties.
  }

  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBody({ description: 'A JPEG of 10 MiB at most.', required: true, schema: { format: 'binary', type: 'string' } })
  @ApiConsumes(JPEG_MEDIA_TYPE)
  @ApiOperation({
    operationId: 'uploadPhoto',
    summary: 'Send a photo, for a recipe to take as its `photoId`. Its metadata are removed. Sent again with the same id, changes nothing',
  })
  @ApiResponse({ description: 'Kept', status: HttpStatus.NO_CONTENT })
  @ApiResponse({ standardSchema: uploadPhotoProblemSchema, status: HttpStatus.CONFLICT })
  @ApiResponse({ standardSchema: validationProblemSchema, status: HttpStatus.UNPROCESSABLE_ENTITY })
  public async upload(
    @currentPrincipal() principal: SessionPrincipal,
    @Param({ schema: uploadParametersSchema }) { id }: UploadParameters,
    @Body() photo: unknown,
  ) {
    // Fastify also reads the JSON and text bodies other routes take.
    if (!Buffer.isBuffer(photo)) {
      throw new UnsupportedMediaTypeException()
    }

    await this.photosService.upload(principal, id, photo)
  }

}

export { MyPhotosController }

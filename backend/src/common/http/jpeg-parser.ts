import type { NestFastifyApplication } from '@nestjs/platform-fastify'

const JPEG_MEDIA_TYPE = 'image/jpeg'
// 10 MiB. Other bodies keep the 1 MiB limit of Fastify.
const MAX_JPEG_BYTES = 10_485_760

// Reads an `image/jpeg` body as a `Buffer`; a longer one is refused with a 413.
const useJpegParser = (app: NestFastifyApplication) => {
  app.getHttpAdapter().getInstance()
    .addContentTypeParser(JPEG_MEDIA_TYPE, { bodyLimit: MAX_JPEG_BYTES, parseAs: 'buffer' }, (_request, body, done) => {
      done(null, body)
    })
}

export { JPEG_MEDIA_TYPE, MAX_JPEG_BYTES, useJpegParser }

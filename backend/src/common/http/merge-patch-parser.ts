import type { NestFastifyApplication } from '@nestjs/platform-fastify'

// Reads `application/merge-patch+json` with the JSON parser of Fastify, which refuses `__proto__` and `constructor`.
const useMergePatchParser = (app: NestFastifyApplication) => {
  const fastify = app.getHttpAdapter().getInstance()

  fastify.addContentTypeParser('application/merge-patch+json', { parseAs: 'string' }, fastify.getDefaultJsonParser('error', 'error'))
}

export { useMergePatchParser }

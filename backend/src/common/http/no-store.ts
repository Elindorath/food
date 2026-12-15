import type { NestFastifyApplication } from '@nestjs/platform-fastify'

// Every response, errors included, tells clients and native HTTP caches not to store it. Fastify refuses a hook once the app is initialized.
const useNoStore = (app: NestFastifyApplication) => {
  app.getHttpAdapter().getInstance()
    .addHook('onRequest', (_request, reply, done) => {
      reply.header('cache-control', 'no-store')
      done()
    })
}

export { useNoStore }

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

// helmet 8's security headers on every response, errors included. Framing is refused, as OWASP recommends for an API.
const useSecurityHeaders = (app: NestFastifyApplication) => {
  app.useSecurityHeaders({
    contentSecurityPolicy: { directives: { frameAncestors: "'none'" } },
    xFrameOptions: { action: 'deny' },
  })
}

export { useSecurityHeaders }

import { useJpegParser } from './jpeg-parser.ts'
import { useMergePatchParser } from './merge-patch-parser.ts'
import { useNoStore } from './no-store.ts'
import { useSecurityHeaders } from './security-headers.ts'

import type { NestFastifyApplication } from '@nestjs/platform-fastify'

// Parsers and hooks of every request and response, for the app and its tests. Fastify refuses them once the app is initialized.
const useHttpConventions = (app: NestFastifyApplication) => {
  useJpegParser(app)
  useMergePatchParser(app)
  useNoStore(app)
  useSecurityHeaders(app)
}

export { useHttpConventions }

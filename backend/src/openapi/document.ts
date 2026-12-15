import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { createSchema } from 'zod-openapi'

import { useProblemMediaType } from './problem-media-type.ts'

import type { INestApplication } from '@nestjs/common'
import type { SwaggerDocumentOptions } from '@nestjs/swagger'
import type { $ZodType } from 'zod/v4/core'

const OPENAPI_VERSION = '3.1.0'

const convertSchema = (schema: unknown, io: 'input' | 'output') => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Every schema passed to route decorators is a Zod schema.
  return createSchema(schema as $ZodType, {
    io,
    openapiVersion: OPENAPI_VERSION,
    opts: {
      /* eslint-disable no-param-reassign -- zod-openapi overrides edit the generated schema in place. */
      override: (context) => {
        // Responses may gain fields; clients must ignore unknown properties. Request bodies reject them.
        if (io === 'output' && context.jsonSchema.additionalProperties === false) {
          delete context.jsonSchema.additionalProperties
        }

        // `z.int()` bounds every integer to the safe range, which constrains nothing a client sends.
        if (context.jsonSchema.minimum === Number.MIN_SAFE_INTEGER) {
          delete context.jsonSchema.minimum
        }

        if (context.jsonSchema.maximum === Number.MAX_SAFE_INTEGER) {
          delete context.jsonSchema.maximum
        }
      },
      /* eslint-enable no-param-reassign */
    },
  })
}

const documentOptions: SwaggerDocumentOptions = {
  standardSchemaConverter: (schema, { schemaType }) => {
    return convertSchema(schema, schemaType)
  },
}

export const createOpenApiDocument = (app: INestApplication) => {
  const builder = new DocumentBuilder()
  const config = builder.setTitle('Food API')
    .setOpenAPIVersion(OPENAPI_VERSION)
    // Relative to the host serving the document; clients set their base URL themselves.
    .addServer('/')
    // Routes take the access token as `Authorization: Bearer`. The token is opaque: no `bearerFormat`.
    .addSecurity('bearer', { scheme: 'bearer', type: 'http' })
    .addSecurityRequirements('bearer')
    .build()

  return useProblemMediaType(SwaggerModule.createDocument(app, config, documentOptions))
}

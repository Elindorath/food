import { writeFile } from 'node:fs/promises'
import process from 'node:process'

import { NestFactory } from '@nestjs/core'
import { FastifyAdapter } from '@nestjs/platform-fastify'

import { AppModule } from '../app.module.ts'

import { createOpenApiDocument } from './document.ts'

const JSON_INDENTATION = 2
// `node generate.js <output>`: the output path follows the node binary and the script.
const OUTPUT_PATH_ARGUMENT = 2
const outputPath = process.argv[OUTPUT_PATH_ARGUMENT] ?? 'openapi.json'

// `preview` builds the module graph without instantiating providers: no database is needed.
// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- NestJS types its options as a class and expects a literal.
const app = await NestFactory.create(AppModule, new FastifyAdapter(), { logger: ['error', 'warn'], preview: true })

await writeFile(outputPath, `${JSON.stringify(createOpenApiDocument(app), undefined, JSON_INDENTATION)}\n`)
await app.close()

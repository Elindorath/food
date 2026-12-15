import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { assert } from 'vitest'

const SCHEMA_DIRECTORY = path.join(import.meta.dirname, '../database/schema')

// The modules of the same files as the `schema` glob of drizzle.config.ts.
const importSchemaModules = async () => {
  const files = await readdir(SCHEMA_DIRECTORY, { encoding: 'utf8', recursive: true })

  return Promise.all(files.filter((file) => {
    return file.endsWith('.ts') && !file.endsWith('.spec.ts')
  }).map(async (file) => {
    // eslint-disable-next-line no-unsanitized/method -- Imports a file of the schema.
    const module: unknown = await import(pathToFileURL(path.join(SCHEMA_DIRECTORY, file)).href)

    assert(isModule(module))

    return module
  }))
}

const isModule = (value: unknown): value is { [key: string]: unknown; } => {
  return typeof value === 'object' && value !== null
}

export { importSchemaModules }

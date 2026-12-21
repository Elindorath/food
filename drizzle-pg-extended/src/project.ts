import { glob, readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

import { isRecord } from './definition-checks.ts'
import { isAccessible } from './is-accessible.ts'

// What drizzle-pg-extended reads from `drizzle.config.ts`.
type DrizzleConfig = {
  out: string;
  schema: string[];
}

// drizzle-kit 1.x has no journal: each migration is a `migration.sql` file in its own folder.
async function folderMigrations(outFolder: string) {
  if (!await isAccessible(outFolder)) {
    return []
  }

  const entries = await readdir(outFolder)
  const files = entries
    .toSorted((left, right) => {
      return left.localeCompare(right)
    })
    .map((entry) => {
      return path.join(outFolder, entry, 'migration.sql')
    })
  const present = await Promise.all(files.map(async (file) => {
    return isAccessible(file)
  }))

  return files.filter((_file, index) => {
    return present[index] === true
  })
}

// What drizzle-pg-extended reads from Drizzle Kit 0.x's `meta/_journal.json`.
function isJournal(value: unknown): value is { readonly entries: ReadonlyArray<{ readonly tag: string; }>; } {
  return isRecord(value) && Array.isArray(value.entries) && value.entries.every((entry) => {
    return isRecord(entry) && typeof entry.tag === 'string'
  })
}

// drizzle-kit 0.x lists the migrations in a journal, as `<tag>.sql` files.
async function journalMigrations(journal: string, outFolder: string) {
  const content: unknown = JSON.parse(await readFile(journal, 'utf8'))

  if (!isJournal(content)) {
    throw new Error(`drizzle-pg-extended cannot read the migrations listed in ${journal}`)
  }

  return content.entries.map(({ tag }) => {
    return path.join(outFolder, `${tag}.sql`)
  })
}

/*
 * The migration files in the order the migrator applies them. Drizzle Kit 0.x lists them in `meta/_journal.json`;
 * 1.0 keeps one `<timestamp>_<name>/migration.sql` folder per migration, sorted by name.
 */
async function migrationFiles(outFolder: string) {
  const journal = path.join(outFolder, 'meta', '_journal.json')

  return await isAccessible(journal) ? journalMigrations(journal, outFolder) : folderMigrations(outFolder)
}

function parseConfig(loaded: unknown): DrizzleConfig {
  const config = (isRecord(loaded) && isRecord(loaded.default)) ? loaded.default : undefined
  const schema = [config?.schema].flat()

  if (config?.dialect !== 'postgresql') {
    throw new Error('drizzle-pg-extended needs a drizzle config with dialect: postgresql')
  }

  // eslint-disable-next-line unicorn/no-negated-array-predicate -- `every()` narrows `schema` to `string[]`, which `some()` doesn't.
  if (schema.length === 0 || !schema.every((entry) => {
    return typeof entry === 'string'
  })) {
    throw new Error('drizzle-pg-extended needs a drizzle config with a schema: a glob or a list of them')
  }

  const { out } = config

  return { out: typeof out === 'string' ? out : 'drizzle', schema }
}

// The files drizzle-kit reads the schema from.
async function schemaFiles(cwd: string, patterns: string[]) {
  const matches = await Promise.all(patterns.map(async (pattern) => {
    return Array.fromAsync(glob(pattern, { cwd }))
  }))

  return [...new Set(matches.flat().map((file) => {
    return path.resolve(cwd, file)
  }))].toSorted((left, right) => {
    // By code unit, so that the order does not depend on the locale.
    return left < right ? -1 : Number(left > right)
  })
}

export { migrationFiles, parseConfig, schemaFiles }
export type { DrizzleConfig }

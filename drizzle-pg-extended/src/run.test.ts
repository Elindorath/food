import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { pgTable, text } from 'drizzle-orm/pg-core'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { readState } from './migration.ts'
import { pgExtension } from './pg-extension.ts'
import { pgFunction } from './pg-function.ts'
import { withPrivileges } from './privileges.ts'
import { runCli } from './run.ts'

import type { Environment } from './run.ts'

const CONFIG = { default: { dialect: 'postgresql', out: './migrations', schema: './schema.ts' } }

const SCHEMA = {
  login: withPrivileges(pgTable('login', { name: text('name') }), { app: ['SELECT', 'INSERT'] }),
  pgTrgm: pgExtension('pg_trgm', { ifNotExists: true }),
}

// A project in a temporary folder, with what the CLI printed, the drizzle-kit commands it ran there and the tags of the migrations they created.
type Project = {
  readonly cwd: string;
  readonly drizzleKitCalls: string[][];
  readonly output: string[];
  readonly tags: string[];
}

function audited(execute: string[]) {
  return pgFunction('audited', { body: 'SELECT 1', execute, language: 'sql', returns: 'integer' })
}

// The CLI's environment in the project, with `schema` as the modules of its schema file.
function environment(project: Project, schema: { [key: string]: unknown; } = SCHEMA): Environment {
  return {
    cwd: project.cwd,
    // The CLI imports the config, then the schema file.
    importModule: vi.fn<Environment['importModule']>().mockResolvedValueOnce(CONFIG).mockResolvedValueOnce(schema),
    sleep: vi.fn<Environment['sleep']>().mockResolvedValue(undefined),
    print: (line) => {
      project.output.push(line)
    },
    printError: (line) => {
      project.output.push(line)
    },
    runDrizzleKit: async (commandArguments) => {
      return runDrizzleKit(project, commandArguments)
    },
  }
}

/*
 * The CLI's environment in the project laid out as drizzle-kit 1.0 does: one folder per migration, sorted by name, after
 * an existing `20260101000002_existing`. Each run of drizzle-kit creates the next of `folders`.
 */
function folderEnvironment(project: Project, folders: string[]): Environment {
  rmSync(path.join(project.cwd, 'migrations/meta'), { force: true, recursive: true })
  mkdirSync(path.join(project.cwd, 'migrations/20260101000002_existing'))
  writeFileSync(path.join(project.cwd, 'migrations/20260101000002_existing/migration.sql'), '-- Custom SQL migration file\n')

  return {
    ...environment(project),
    runDrizzleKit: async (commandArguments) => {
      const folder = folders[project.drizzleKitCalls.length]

      if (folder === undefined) {
        throw new Error('drizzle-kit ran more often than expected')
      }

      project.drizzleKitCalls.push(commandArguments)
      mkdirSync(path.join(project.cwd, 'migrations', folder))
      await writeFile(path.join(project.cwd, 'migrations', folder, 'migration.sql'), '-- Custom SQL migration file\n')

      return 0
    },
  }
}

function migration({ cwd }: Project, tag: string) {
  return readFileSync(path.join(cwd, `migrations/${tag}.sql`), 'utf8')
}

// Creates the custom migration as drizzle-kit 0.31 does: a `<index>_<name>.sql` file listed in the journal.
async function runDrizzleKit({ cwd, drizzleKitCalls, tags }: Project, commandArguments: string[]) {
  drizzleKitCalls.push(commandArguments)

  const name = commandArguments.find((argument) => {
    return argument.startsWith('--name=')
  })?.slice('--name='.length) ?? 'custom'
  const tag = `${String(tags.length).padStart(4, '0')}_${name}`

  tags.push(tag)
  await writeFile(path.join(cwd, `migrations/${tag}.sql`), '-- Custom SQL migration file\n')
  await writeFile(path.join(cwd, 'migrations/meta/_journal.json'), JSON.stringify({
    entries: tags.map((entry) => {
      return { tag: entry }
    }),
  }))

  return 0
}

// A scope is given, as the vitest plugin reads `extend('name', fixture)` as a test.
const it = baseIt.extend('project', { scope: 'test' }, (): Project => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'drizzle-pg-extended-'))

  mkdirSync(path.join(cwd, 'migrations/meta'), { recursive: true })
  writeFileSync(path.join(cwd, 'migrations/meta/_journal.json'), JSON.stringify({ entries: [] }))
  writeFileSync(path.join(cwd, 'schema.ts'), '')

  return { cwd, drizzleKitCalls: [], output: [], tags: [] }
})

describe(runCli, () => {
  it('should write the extensions into a migration before the schema', async ({ project }) => {
    expect.assertions(3)

    await expect(runCli(['generate', '--phase=pre'], environment(project))).resolves.toBe(0)
    expect(project.drizzleKitCalls).toStrictEqual([
      ['generate', '--custom', '--name=drizzle_pg_extended_pre', `--config=${path.join(project.cwd, 'drizzle.config.ts')}`],
    ])
    expect(migration(project, '0000_drizzle_pg_extended_pre')).toContain('\nCREATE EXTENSION IF NOT EXISTS "pg_trgm";\n')
  })

  it('should write the other objects into a migration after it', async ({ project }) => {
    expect.assertions(3)

    await runCli(['generate', '--phase=pre'], environment(project))

    await expect(runCli(['generate', '--phase=post'], environment(project))).resolves.toBe(0)
    expect(migration(project, '0001_drizzle_pg_extended_post')).toContain('\nGRANT SELECT, INSERT ON "login" TO "app";\n')
    expect(readState(migration(project, '0001_drizzle_pg_extended_post'))?.map(({ key }) => {
      return key
    })).toStrictEqual([
      'extension:pg_trgm',
      'privileges:login:app',
    ])
  })

  it('should write nothing when the migrations match the schema', async ({ project }) => {
    expect.assertions(3)

    await runCli(['generate', '--phase=pre'], environment(project))
    await runCli(['generate', '--phase=post'], environment(project))

    await expect(runCli(['generate', '--phase=pre'], environment(project))).resolves.toBe(0)
    await expect(runCli(['generate', '--phase=post'], environment(project))).resolves.toBe(0)
    expect(project.drizzleKitCalls).toHaveLength(2)
  })

  it('should check that the migrations match the schema', async ({ project }) => {
    expect.assertions(3)

    await expect(runCli(['check'], environment(project))).resolves.toBe(1)
    expect(project.output.at(-1)).toContain('GRANT SELECT, INSERT ON "login" TO "app";')

    await runCli(['generate', '--phase=post'], environment(project))

    await expect(runCli(['check'], environment(project))).resolves.toBe(0)
  })

  it('should drop an object removed from the schema before the schema migration', async ({ project }) => {
    expect.assertions(2)

    await runCli(['generate', '--phase=post'], environment(project))

    await expect(runCli(['generate', '--phase=pre'], environment(project, { pgTrgm: SCHEMA.pgTrgm }))).resolves.toBe(0)
    expect(migration(project, '0001_drizzle_pg_extended_pre')).toContain('\nREVOKE ALL ON "login" FROM "app";\n')
  })

  it('should take back the privileges of a role the table no longer names', async ({ project }) => {
    expect.assertions(3)

    const login = pgTable('login', { name: text('name') })

    await runCli(['generate', '--phase=post'], environment(project, { login: withPrivileges(login, { app: ['SELECT'], reporting: ['SELECT'] }) }))

    await expect(runCli(['generate', '--phase=pre'], environment(project, { login: withPrivileges(login, { app: ['SELECT'] }) }))).resolves.toBe(0)
    expect(migration(project, '0001_drizzle_pg_extended_pre')).toContain('\nREVOKE ALL ON "login" FROM "reporting";\n')
    expect(migration(project, '0001_drizzle_pg_extended_pre')).not.toContain('FROM "app"')
  })

  it('should take back EXECUTE from a role the function no longer names, and keep the function', async ({ project }) => {
    expect.assertions(3)

    await runCli(['generate', '--phase=post'], environment(project, { audited: audited(['app', 'reporting']) }))

    await expect(runCli(['generate', '--phase=pre'], environment(project, { audited: audited(['app']) }))).resolves.toBe(0)
    expect(migration(project, '0001_drizzle_pg_extended_pre')).toContain(
      '\nREVOKE EXECUTE ON FUNCTION "audited"() FROM "reporting";\n',
    )
    expect(migration(project, '0001_drizzle_pg_extended_pre')).not.toContain('\nDROP FUNCTION')
  })

  it('should create the migration again when it does not sort last', async ({ project }) => {
    expect.assertions(5)

    const folderProject = folderEnvironment(project, ['20260101000001_drizzle_pg_extended_post', '20260101000003_drizzle_pg_extended_post'])

    await expect(runCli(['generate', '--phase=post'], folderProject)).resolves.toBe(0)
    expect(project.drizzleKitCalls).toHaveLength(2)
    expect(folderProject.sleep).toHaveBeenCalledExactlyOnceWith(1_000)
    expect(existsSync(path.join(project.cwd, 'migrations/20260101000001_drizzle_pg_extended_post'))).toBe(false)
    expect(readFileSync(path.join(project.cwd, 'migrations/20260101000003_drizzle_pg_extended_post/migration.sql'), 'utf8'))
      .toContain('\nGRANT SELECT, INSERT ON "login" TO "app";\n')
  })

  it('should give up when the migration never sorts last', async ({ project }) => {
    expect.assertions(3)

    const folderProject = folderEnvironment(project, Array.from({ length: 3 }, () => {
      return '20260101000001_drizzle_pg_extended_post'
    }))

    await expect(runCli(['generate', '--phase=post'], folderProject)).resolves.toBe(1)
    expect(project.drizzleKitCalls).toHaveLength(3)
    expect(folderProject.sleep).toHaveBeenCalledTimes(3)
  })

  it('should reject an unknown command or phase', async ({ project }) => {
    expect.assertions(3)

    await expect(runCli(['generate'], environment(project))).resolves.toBe(1)
    await expect(runCli(['generate', '--phase=later'], environment(project))).resolves.toBe(1)
    await expect(runCli(['push'], environment(project))).resolves.toBe(1)
  })
})

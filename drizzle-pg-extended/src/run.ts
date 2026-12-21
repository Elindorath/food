import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { inspect, parseArgs } from 'node:util'

import { collectSqlObjects } from './collect.ts'
import { isRecord } from './definition-checks.ts'
import { latestState, renderMigration } from './migration.ts'
import { plan } from './plan.ts'
import { migrationFiles, parseConfig, schemaFiles } from './project.ts'

import type { Phase, Plan } from './plan.ts'
import type { DrizzleConfig } from './project.ts'
import type { SqlObject } from './sql-object.ts'

type Environment = {
  cwd: string;
  // Loads TypeScript files as drizzle-kit does.
  importModule: (file: string) => Promise<unknown>;
  print: (text: string) => void;
  printError: (text: string) => void;
  // Returns the exit code.
  runDrizzleKit: (commandArguments: string[]) => Promise<number>;
  sleep: (milliseconds: number) => Promise<undefined>;
}

const USAGE = `Usage: drizzle-pg-extended <command> [options]

Writes what drizzle-kit cannot express into migrations: extensions, WITHOUT OVERLAPS constraints, table privileges,
functions and triggers.

Commands:
  generate --phase=pre   Before drizzle-kit generate: drops what changed or went away, creates or updates extensions
  generate --phase=post  After drizzle-kit generate: creates or replaces what is new or changed, drops removed extensions
  check                  Exits with 1 when the schema changed without a migration

Options:
  -c, --config <file>  The drizzle-kit config, by default drizzle.config.ts
`

type Project = {
  config: DrizzleConfig;
  configFile: string;
  objects: SqlObject[];
}

async function loadProject(environment: Environment, requestedConfig = 'drizzle.config.ts'): Promise<Project> {
  const configFile = path.resolve(environment.cwd, requestedConfig)
  const config = parseConfig(await environment.importModule(configFile))
  const files = await schemaFiles(environment.cwd, config.schema)
  // `Array.fromAsync` starts an import only once the previous one is done.
  const loaded = await Array.fromAsync(files, async (file) => {
    return environment.importModule(file)
  })
  const modules = loaded.filter((module) => {
    return isRecord(module)
  })

  return { config, configFile, objects: collectSqlObjects(modules) }
}

async function newestFirst(files: string[]) {
  return Promise.all(files.toReversed().map(async (file) => {
    return readFile(file, 'utf8')
  }))
}

function outFolder(environment: Environment, project: Project) {
  return path.resolve(environment.cwd, project.config.out)
}

async function pendingPlan(environment: Environment, project: Project, phase: Phase) {
  const migrations = await newestFirst(await migrationFiles(outFolder(environment, project)))

  return plan(latestState(migrations), project.objects, phase)
}

// Drizzle Kit 1.0 names migration folders by the second: ours may sort before the one created in the same second.
const ATTEMPTS = 3
const ATTEMPT_DELAY_MILLISECONDS = 1_000

type Generation = {
  environment: Environment;
  folder: string;
  pending: Plan;
  phase: Phase;
  project: Project;
}

// An attempt starts only once the previous one is consumed.
async function* attempts(generation: Generation) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    yield createMigration(generation)
  }
}

async function check(environment: Environment, project: Project) {
  const { statements } = await pendingPlan(environment, project, 'post')

  if (statements.length === 0) {
    environment.print('drizzle-pg-extended: the migrations match the schema.')

    return 0
  }

  environment.printError(
    `drizzle-pg-extended: the schema changed without a migration. Pending:\n\n${statements.join('\n')}`,
  )

  return 1
}

// The one migration drizzle-kit added to `before`, else `undefined`.
function createdMigration(environment: Environment, before: string[], after: string[]) {
  const created = after.filter((migration) => {
    return !before.includes(migration)
  })
  const [file] = created

  if (file === undefined || created.length !== 1) {
    environment.printError(`drizzle-pg-extended: expected drizzle-kit to create one migration, found ${created.length}`)

    return undefined
  }

  return file
}

// `retry` when the migration drizzle-kit created does not sort last: it is removed.
async function createMigration(generation: Generation): Promise<number | 'retry'> {
  const { environment, folder } = generation
  const before = await migrationFiles(folder)
  const status = await runCustomGenerate(generation)

  if (status !== 0) {
    return status
  }

  const after = await migrationFiles(folder)
  const file = createdMigration(environment, before, after)

  return file === undefined ? 1 : writeMigration(generation, file, after.at(-1) === file)
}

async function generate(environment: Environment, project: Project, phase: Phase) {
  const pending = await pendingPlan(environment, project, phase)

  if (pending.statements.length === 0) {
    environment.print(`drizzle-pg-extended (${phase}): nothing to generate.`)

    return 0
  }

  const generation = { environment, folder: outFolder(environment, project), pending, phase, project }

  for await (const status of attempts(generation)) {
    if (status !== 'retry') {
      return status
    }
  }

  environment.printError(`drizzle-pg-extended: could not create a migration that sorts last in ${ATTEMPTS} attempts`)

  return 1
}

function parseCommandLine(argv: string[]) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    // eslint-disable-next-line unicorn/name-replacements -- Option of Node.js's `parseArgs`.
    args: argv,
    options: {
      config: { short: 'c', type: 'string' },
      help: { short: 'h', type: 'boolean' },
      phase: { type: 'string' },
    },
  })
  const [command] = positionals

  return { command, config: values.config, help: values.help === true, phase: parsePhase(values.phase) }
}

function parsePhase(phase: string | undefined): Phase | undefined {
  return (phase === 'pre' || phase === 'post') ? phase : undefined
}

async function runCli(argv: string[], environment: Environment) {
  try {
    return await runCommand(argv, environment)
  } catch (error) {
    environment.printError(`drizzle-pg-extended: ${Error.isError(error) ? error.message : inspect(error)}`)

    return 1
  }
}

async function runCommand(argv: string[], environment: Environment) {
  const { command, config, help, phase } = parseCommandLine(argv)

  if (help) {
    environment.print(USAGE)

    return 0
  }

  if (command === 'check') {
    return check(environment, await loadProject(environment, config))
  }

  if (command === 'generate' && phase !== undefined) {
    return generate(environment, await loadProject(environment, config), phase)
  }

  environment.printError(USAGE)

  return 1
}

// `drizzle-kit generate --custom` creates an empty migration, for this command to fill.
async function runCustomGenerate({ environment, phase, project }: Generation) {
  const status = await environment.runDrizzleKit([
    'generate',
    '--custom',
    `--name=drizzle_pg_extended_${phase}`,
    `--config=${project.configFile}`,
  ])

  if (status !== 0) {
    environment.printError(`drizzle-pg-extended: drizzle-kit generate --custom failed with exit code ${status}`)
  }

  return status
}

// A migration that does not sort last would run before the ones already there: it is removed, to create again.
async function writeMigration({ environment, pending, phase }: Generation, file: string, isLast: boolean): Promise<number | 'retry'> {
  if (!isLast) {
    await rm(path.dirname(file), { force: true, recursive: true })
    await environment.sleep(ATTEMPT_DELAY_MILLISECONDS)

    return 'retry'
  }

  await writeFile(file, renderMigration(pending.statements, pending.objects))
  environment.print(
    `drizzle-pg-extended (${phase}): wrote ${pending.statements.length} statements to ${path.relative(environment.cwd, file)}`,
  )

  return 0
}

export { runCli, USAGE }
export type { Environment }

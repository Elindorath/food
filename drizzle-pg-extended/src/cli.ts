#!/usr/bin/env node

/*
 * Everything but this file, the schema included, is loaded through one jiti instance, as drizzle-kit does, so that the
 * schema files and this package share their modules.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'

import { createJiti } from 'jiti'

import { isAccessible } from './is-accessible.ts'

import type { runCli } from './run.ts'

const DRIZZLE_KIT = 'drizzle-kit'
const MANIFEST_FILE = 'package.json'

// drizzle-kit does not export its package.json: looks for it from its entry point up.
async function drizzleKitBin(projectFolder: string) {
  return drizzleKitBinFrom(path.dirname(createRequire(path.join(projectFolder, MANIFEST_FILE)).resolve(DRIZZLE_KIT)))
}

// The closest folder whose manifest is drizzle-kit's. Manifests are only read: reading them all at once is safe.
async function drizzleKitBinFrom(entryFolder: string) {
  const manifests = await Promise.all(folderAndParents(entryFolder).map(async (folder) => {
    return { folder, manifest: await readManifest(folder) }
  }))
  const drizzleKit = manifests.find(({ manifest }) => {
    return jsonValue(manifest, 'name') === DRIZZLE_KIT
  })

  if (drizzleKit === undefined) {
    throw new Error('drizzle-kit is not installed')
  }

  const bins = jsonValue(drizzleKit.manifest, 'bin')
  const bin = typeof bins === 'string' ? bins : jsonValue(bins, DRIZZLE_KIT)

  if (typeof bin !== 'string') {
    throw new TypeError(`drizzle-kit in ${drizzleKit.folder} has no bin`)
  }

  return path.resolve(drizzleKit.folder, bin)
}

// From `folder` up to the root of the file system.
function folderAndParents(folder: string) {
  const folders = [folder]
  let current = folder

  while (path.dirname(current) !== current) {
    current = path.dirname(current)
    folders.push(current)
  }

  return folders
}

// The value at `keys` in parsed JSON, or `undefined` when there is none.
function jsonValue(value: unknown, ...keys: string[]): unknown {
  let current = value

  for (const key of keys) {
    current = (typeof current === 'object' && current !== null) ? Reflect.get(current, key) : undefined
  }

  return current
}

// `undefined` when the folder has no manifest.
async function readManifest(folder: string): Promise<unknown> {
  const manifestFile = path.join(folder, MANIFEST_FILE)

  return await isAccessible(manifestFile) ? JSON.parse(await readFile(manifestFile, 'utf8')) : undefined
}

// jiti ignores the `paths` of tsconfig.json, which the schema files use. Only `prefix/*` patterns are read.
async function tsconfigAliases(projectFolder: string) {
  const paths = jsonValue(JSON.parse(await readFile(path.join(projectFolder, 'tsconfig.json'), 'utf8')), 'compilerOptions', 'paths')
  const patterns = (typeof paths === 'object' && paths !== null) ? Object.keys(paths) : []

  return Object.fromEntries(
    patterns.flatMap((pattern) => {
      const target = jsonValue(paths, pattern, '0')

      return (typeof target === 'string' && pattern.endsWith('/*') && target.endsWith('/*'))
        ? [[pattern.slice(0, -1), path.join(path.resolve(projectFolder, target.slice(0, -1)), '/')]]
        : []
    }),
  )
}

const cwd = process.cwd()
const jiti = createJiti(import.meta.url, { alias: await tsconfigAliases(cwd), interopDefault: false })
// `.ts` in the sources, `.js` once built.
const run = await jiti.import<{ runCli: typeof runCli; }>(`./run${path.extname(import.meta.filename)}`)

// `drizzle-kit generate --custom` only writes an empty migration: it asks nothing.
const DRIZZLE_KIT_TIMEOUT_MILLISECONDS = 60_000

// `process.argv` starts with the paths of Node.js and of this script.
const SCRIPT_ARGUMENTS_INDEX = 2

process.exitCode = await run.runCli(process.argv.slice(SCRIPT_ARGUMENTS_INDEX), {
  cwd,
  importModule: async (file) => {
    return jiti.import(file)
  },
  print: (text) => {
    process.stdout.write(`${text}\n`)
  },
  printError: (text) => {
    process.stderr.write(`${text}\n`)
  },
  runDrizzleKit: async (commandArguments) => {
    const child = spawn(process.execPath, [await drizzleKitBin(cwd), ...commandArguments], {
      cwd,
      stdio: 'inherit',
      timeout: DRIZZLE_KIT_TIMEOUT_MILLISECONDS,
    })
    const closeArguments: unknown[] = await once(child, 'close')
    const [code] = closeArguments

    // A process killed by a signal has no exit code.
    return typeof code === 'number' ? code : 1
  },
  sleep: async (milliseconds) => {
    return wait<undefined>(milliseconds)
  },
})

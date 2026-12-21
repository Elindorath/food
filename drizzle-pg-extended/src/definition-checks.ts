import { Buffer } from 'node:buffer'

import { is, SQL } from 'drizzle-orm'

// An object defined outside the schema files, by name.
type NamedReference = { readonly name: string; readonly schema?: string | undefined; }

// SQL written as text, or a `sql` template whose values are inlined.
type SqlText = string | SQL

// Postgres truncates longer identifiers.
const MAX_IDENTIFIER_BYTES = 63

type Check = { readonly isBroken: boolean; readonly label: string; readonly message: string; }

type UnknownRecord = { readonly [key: string]: unknown; }

function assertIdentifier(value: unknown, label: string): asserts value is string {
  assertText(value, label)
  assertIdentifierName(value, label)
}

// The checks of `assertIdentifier()` for a value already known to be a string, such as a key.
function assertIdentifierName(value: string, label: string) {
  assertNotBlank(value, label)

  if (Buffer.byteLength(value) > MAX_IDENTIFIER_BYTES) {
    fail(label, `must be at most ${MAX_IDENTIFIER_BYTES} bytes, got ${JSON.stringify(value)}`)
  }
}

// The check of `assertText()` for a value already known to be a string, such as a key.
function assertNotBlank(value: string, label: string) {
  if (value.trim() === '') {
    fail(label, `must be a non-empty string, got ${JSON.stringify(value)}`)
  }
}

function assertOneOf(value: unknown, allowed: ReadonlySet<string>, label: string): asserts value is string {
  if (typeof value !== 'string' || !allowed.has(value)) {
    fail(label, `must be one of ${[...allowed].join(', ')}, got ${JSON.stringify(value)}`)
  }
}

function assertOptionalBoolean(value: unknown, label: string): asserts value is boolean | undefined {
  if (value !== undefined && typeof value !== 'boolean') {
    fail(label, `must be a boolean, got ${JSON.stringify(value)}`)
  }
}

function assertOptionalOneOf(value: unknown, allowed: ReadonlySet<string>, label: string): asserts value is string | undefined {
  if (value !== undefined) {
    assertOneOf(value, allowed, label)
  }
}

function assertOptionalPositive(value: unknown, label: string) {
  if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)) {
    fail(label, `must be a positive number, got ${JSON.stringify(value)}`)
  }
}

function assertRecord(value: unknown, label: string): asserts value is UnknownRecord {
  if (!isRecord(value)) {
    fail(label, 'must be an object')
  }
}

// A `{ name, schema? }` reference to an object not defined here.
function assertReference(value: unknown, label: string) {
  if (!isRecord(value)) {
    fail(label, 'must be a { name, schema? } reference')
  }

  assertIdentifier(value.name, `${label} name`)

  if (value.schema !== undefined) {
    assertIdentifier(value.schema, `${label} schema`)
  }
}

function assertSqlText(value: unknown, label: string): asserts value is SqlText {
  if (!isSqlText(value)) {
    fail(label, 'must be a string or a sql`` template')
  }
}

function assertText(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string') {
    fail(label, `must be a non-empty string, got ${JSON.stringify(value)}`)
  }

  assertNotBlank(value, label)
}

function fail(label: string, message: string): never {
  throw new TypeError(`${label} ${message}`)
}

// Fails with the first check that is broken, in the order listed.
function failOnFirst(checks: readonly Check[]) {
  const broken = checks.find(({ isBroken }) => {
    return isBroken
  })

  if (broken !== undefined) {
    fail(broken.label, broken.message)
  }
}

/*
 * A frozen copy of the plain objects and arrays in `value`.
 * Frozen objects, such as definitions, and class instances, such as tables and `sql` templates, are kept as they are.
 */
function frozenCopy<TValue>(value: TValue): TValue
function frozenCopy(value: unknown): unknown {
  if (Object.isFrozen(value)) {
    return value
  }

  if (Array.isArray(value)) {
    return Object.freeze((value as unknown[]).map((item) => {
      return frozenCopy(item)
    }))
  }

  if (isRecord(value) && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => {
      return [key, frozenCopy(item)]
    })))
  }

  return value
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSqlText(value: unknown): value is SqlText {
  return typeof value === 'string' || is(value, SQL)
}

export {
  assertIdentifier,
  assertIdentifierName,
  assertNotBlank,
  assertOneOf,
  assertOptionalBoolean,
  assertOptionalOneOf,
  assertOptionalPositive,
  assertRecord,
  assertReference,
  assertSqlText,
  assertText,
  fail,
  failOnFirst,
  frozenCopy,
  isRecord,
  isSqlText,
}
export type { NamedReference, SqlText, UnknownRecord }

import { is } from 'drizzle-orm'
import { PgColumn, PgTable, PgView } from 'drizzle-orm/pg-core'

import {
  assertIdentifier,
  assertOneOf,
  assertOptionalBoolean,
  assertOptionalOneOf,
  assertReference,
  fail,
  failOnFirst,
  isRecord,
  isSqlText,
} from './definition-checks.ts'
import { isPgFunctionDefinition } from './pg-function.ts'

import type { UnknownRecord } from './definition-checks.ts'

const TARGET_KINDS = ['table', 'view', 'foreignTable'] as const
const INSTEAD_OF = 'instead of'
const NOT_FOR_CONSTRAINT_TRIGGERS = 'is not supported by constraint triggers'
const TIMINGS = new Set(['after', 'before', INSTEAD_OF])
const EVENTS = new Set(['delete', 'insert', 'truncate', 'update'])
const LEVELS = new Set(['row', 'statement'])
const DEFERRABILITIES = new Set(['initially deferred', 'initially immediate'])

type Shape = {
  readonly constraint: boolean;
  readonly events: ReadonlySet<string>;
  readonly forEach: string;
  readonly target: Target;
  readonly timing: string;
}

type Target = {
  readonly kind: typeof TARGET_KINDS[number];
  // The Drizzle table, when the target is one.
  readonly table: PgTable | undefined;
}

function isTriggerFunction({ arguments: functionArguments, returns }: { readonly arguments?: readonly unknown[]; readonly returns?: unknown; }) {
  return (functionArguments === undefined || functionArguments.length === 0) && typeof returns === 'string' && returns.toLowerCase() === 'trigger'
}

function validateArguments(triggerArguments: unknown, label: string) {
  if (triggerArguments === undefined) {
    return
  }

  if (!Array.isArray(triggerArguments)) {
    fail(label, 'must be an array')
  }

  for (const [index, argument] of (triggerArguments as unknown[]).entries()) {
    const isValid = typeof argument === 'string' || (typeof argument === 'number' && Number.isFinite(argument)) || is(argument, PgColumn)

    if (!isValid) {
      fail(`${label}[${index}]`, `must be a string, a number or a column, got ${JSON.stringify(argument)}`)
    }
  }
}

// The function the trigger runs, and the arguments it passes.
function validateCall(options: UnknownRecord, label: string) {
  validateTriggerFunction(options.function, `${label} function`)
  validateArguments(options.arguments, `${label} arguments`)
}

// A column is named, or is a column of the trigger's table.
function validateColumn(column: unknown, target: Target, label: string) {
  if (!is(column, PgColumn)) {
    assertIdentifier(column, label)

    return
  }

  if (target.table !== undefined && column.table !== target.table) {
    fail(label, `must be a column of the trigger's table, got ${column.name}`)
  }
}

function validateColumns(columns: unknown, { events, target }: Shape, label: string) {
  if (columns === undefined) {
    return
  }

  if (!events.has('update')) {
    fail(label, 'only apply to the update event')
  }

  if (!Array.isArray(columns) || columns.length === 0) {
    fail(label, 'must list at least one column')
  }

  for (const [index, column] of (columns as unknown[]).entries()) {
    validateColumn(column, target, `${label}[${index}]`)
  }
}

function validateCombination(options: UnknownRecord, { constraint, events, forEach, target, timing }: Shape, label: string) {
  const isInsteadOf = timing === INSTEAD_OF

  failOnFirst([
    { isBroken: forEach !== 'statement' && events.has('truncate'), label: `${label} events`, message: 'truncate needs a statement-level trigger' },
    { isBroken: isInsteadOf && target.kind !== 'view', label: `${label} timing`, message: 'instead of needs a view' },
    { isBroken: isInsteadOf && forEach !== 'row', label: `${label} forEach`, message: 'must be row for an instead of trigger' },
    { isBroken: isInsteadOf && options.when !== undefined, label: `${label} when`, message: 'is not supported by instead of triggers' },
    { isBroken: isInsteadOf && options.columns !== undefined, label: `${label} columns`, message: 'are not supported by instead of triggers' },
    {
      isBroken: !isInsteadOf && forEach !== 'statement' && target.kind === 'view',
      label: `${label} forEach`,
      message: 'must be statement for a before or after trigger on a view',
    },
    { isBroken: constraint && options.orReplace === true, label: `${label} orReplace`, message: NOT_FOR_CONSTRAINT_TRIGGERS },
    { isBroken: constraint && timing !== 'after', label: `${label} timing`, message: 'must be after for a constraint trigger' },
    { isBroken: constraint && forEach !== 'row', label: `${label} forEach`, message: 'must be row for a constraint trigger' },
    { isBroken: constraint && target.kind !== 'table', label: `${label} ${target.kind}`, message: 'cannot have a constraint trigger, only a table can' },
  ])
}

function validateConstraint(constraint: unknown, label: string) {
  if (constraint === undefined || constraint === true) {
    return
  }

  if (!isRecord(constraint)) {
    fail(label, 'must be true or { from?, deferrable? }')
  }

  if (constraint.from !== undefined && !is(constraint.from, PgTable)) {
    assertReference(constraint.from, `${label}.from`)
  }

  assertOptionalOneOf(constraint.deferrable, DEFERRABILITIES, `${label}.deferrable`)
}

function validateEvents(events: unknown, label: string): ReadonlySet<string> {
  if (!Array.isArray(events) || events.length === 0) {
    fail(label, 'must list at least one of insert, update, delete, truncate')
  }

  const listed = new Set<string>()

  for (const [index, event] of (events as unknown[]).entries()) {
    assertOneOf(event, EVENTS, `${label}[${index}]`)

    if (listed.has(event)) {
      fail(label, `lists ${event} twice`)
    }

    listed.add(event)
  }

  return listed
}

// `INSTEAD OF` and constraint triggers are row-level only: the level is then optional.
function validateLevel(forEach: unknown, isRowOnly: boolean, label: string) {
  assertOptionalOneOf(forEach, LEVELS, label)

  const level = forEach ?? (isRowOnly ? 'row' : undefined)

  if (level === undefined) {
    fail(label, 'is required for before and after triggers, which Postgres makes statement-level by default')
  }

  return level
}

// Checks what the types cannot, and what a caller without them may get wrong.
function validatePgTrigger(name: unknown, options: unknown) {
  assertIdentifier(name, 'pgTrigger name')

  const label = `pgTrigger('${name}')`

  if (!isRecord(options)) {
    fail(label, 'options must be an object')
  }

  const shape = validateShape(options, label)

  validateCombination(options, shape, label)
  validateColumns(options.columns, shape, `${label} columns`)
  validateReferencing(options, shape, `${label} referencing`)
  validateWhen(options.when, shape, `${label} when`)
  validateCall(options, label)
}

function validateReferencing(options: UnknownRecord, { constraint, events, target, timing }: Shape, label: string) {
  const { referencing } = options

  if (referencing === undefined) {
    return
  }

  if (!isRecord(referencing)) {
    fail(label, 'must be { old?, new? }')
  }

  failOnFirst([
    { isBroken: timing !== 'after', label, message: 'needs an after trigger' },
    { isBroken: constraint, label, message: NOT_FOR_CONSTRAINT_TRIGGERS },
    { isBroken: target.kind !== 'table', label, message: 'needs a table: neither a view nor a foreign table' },
    { isBroken: events.size !== 1, label, message: 'needs a single event' },
    { isBroken: options.columns !== undefined, label, message: 'cannot be used with columns' },
    { isBroken: referencing.old === undefined && referencing.new === undefined, label, message: 'must name old, new or both' },
  ])
  validateTransitionTable(referencing.old, events.has('update') || events.has('delete'), { label: `${label}.old`, message: 'needs an update or delete event' })
  validateTransitionTable(referencing.new, events.has('insert') || events.has('update'), { label: `${label}.new`, message: 'needs an insert or update event' })

  if (referencing.old === referencing.new) {
    fail(label, 'needs different names for old and new')
  }
}

function validateShape(options: UnknownRecord, label: string): Shape {
  const target = validateTarget(options, label)

  assertOneOf(options.timing, TIMINGS, `${label} timing`)

  const { timing } = options
  const events = validateEvents(options.events, `${label} events`)

  validateConstraint(options.constraint, `${label} constraint`)

  // Once validated, any constraint makes a constraint trigger.
  const isConstraint = options.constraint !== undefined

  assertOptionalBoolean(options.orReplace, `${label} orReplace`)

  return { constraint: isConstraint, events, forEach: validateLevel(options.forEach, timing === INSTEAD_OF || isConstraint, `${label} forEach`), target, timing }
}

function validateTarget(options: UnknownRecord, label: string): Target {
  const kinds = TARGET_KINDS.filter((candidate) => {
    return options[candidate] !== undefined
  })
  const [kind] = kinds

  if (kind === undefined || kinds.length !== 1) {
    fail(label, 'needs exactly one of table, view or foreignTable')
  }

  const target = options[kind]

  if (kind === 'table' && is(target, PgTable)) {
    return { kind, table: target }
  }

  if (!(kind === 'view' && is(target, PgView))) {
    assertReference(target, `${label} ${kind}`)
  }

  return { kind, table: undefined }
}

// `undefined` when only the other transition table is named.
function validateTransitionTable(name: unknown, hasEvent: boolean, { label, message }: { readonly label: string; readonly message: string; }) {
  if (name === undefined) {
    return
  }

  assertIdentifier(name, label)

  if (!hasEvent) {
    fail(label, message)
  }
}

function validateTriggerFunction(target: unknown, label: string) {
  if (isPgFunctionDefinition(target)) {
    if (!isTriggerFunction(target)) {
      fail(label, `${target.name} must take no arguments and return trigger`)
    }

    return
  }

  if (isRecord(target) && target.body !== undefined) {
    fail(label, 'must be a pgFunction definition or a { name, schema? } reference')
  }

  assertReference(target, label)
}

function validateWhen(when: unknown, { forEach, target }: Shape, label: string) {
  if (when === undefined) {
    return
  }

  if (typeof when === 'function') {
    if (forEach !== 'row') {
      fail(label, 'callback needs a row-level trigger, as a statement-level condition cannot read the rows')
    }

    if (target.table === undefined) {
      fail(label, 'callback needs a Drizzle table; pass the condition as sql`` instead')
    }

    return
  }

  if (!isSqlText(when)) {
    fail(label, 'must be a string, a sql`` template or a callback')
  }
}

export { validatePgTrigger }

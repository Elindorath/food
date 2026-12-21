import { assertIdentifier, assertNotBlank, assertOptionalBoolean, assertOptionalOneOf, assertOptionalPositive, assertRecord, assertReference, assertSqlText, assertText, fail, failOnFirst, frozenCopy, isRecord, isSqlText } from './definition-checks.ts'
import { hasOutputArguments, validateArguments } from './pg-function-arguments.ts'

import type { NamedReference, SqlText, UnknownRecord } from './definition-checks.ts'

type Attributes = {
  // Positive. Defaults to 1 for `c` and `internal`, else 100, in units of `cpu_operator_cost`.
  readonly cost?: number;

  /*
   * The roles that may call the function, besides its owner. When given, `PUBLIC` cannot: an empty list leaves the
   * owner only, as a trigger function needs. Defaults to the privileges the function already has.
   */
  readonly execute?: readonly string[];
  // Superuser only.
  readonly leakproof?: boolean;
  readonly orReplace?: boolean;
  // Defaults to `unsafe`.
  readonly parallel?: 'restricted' | 'safe' | 'unsafe';
  // Defaults to none: the function is created in the first schema of the `search_path`.
  readonly schema?: string;
  // Defaults to `invoker`.
  readonly security?: 'definer' | 'invoker';
  readonly set?: Readonly<{ [key: string]: SettingValue; }>;
  // `RETURNS NULL ON NULL INPUT`. Defaults to `CALLED ON NULL INPUT`.
  readonly strict?: boolean;
  // The planner support function. Superuser only.
  readonly support?: FunctionReference | PgFunctionDefinition;
  // `TRANSFORM FOR TYPE …`.
  readonly transforms?: readonly [string, ...string[]];
  // Defaults to `volatile`.
  readonly volatility?: 'immutable' | 'stable' | 'volatile';
  readonly window?: boolean;
}

// The error message for an argument list `CREATE FUNCTION` rejects, else `true`.
type CheckArguments<TArguments, TDefaulted = false, TVariadic = false> = TArguments extends readonly [infer Head, ...infer Rest]
  ? Head extends OutputArgument
    ? CheckArguments<Rest, TDefaulted, TVariadic>
    : TVariadic extends true
      ? 'Only OUT arguments can follow a VARIADIC one'
      : Head extends { readonly default: SqlText; }
        ? CheckArguments<Rest, true, Head extends VariadicArgument ? true : false>
        : TDefaulted extends true
          ? 'Every input argument after one with a default needs a default'
          : CheckArguments<Rest, TDefaulted, Head extends VariadicArgument ? true : false>
  : true

type Definition =

  /*
   * `AS 'definition'`: the source for a procedural language or `sql`, the function name for `internal`,
   * the object file for `c`.
   */
  | { readonly body: SqlBody; readonly language?: 'sql'; }
  // `AS 'obj_file', 'link_symbol'`. The link symbol defaults to the function name.
  | { readonly body: SqlText; readonly language: string; }
  // A body parsed when the function is created, which cannot use polymorphic argument types.
  | { readonly body: { readonly file: string; readonly symbol?: string; }; readonly language: 'c'; }

type FunctionArgument = InputArgument | OutputArgument | VariadicArgument

type FunctionOptions<
  TArguments extends readonly FunctionArgument[] = readonly FunctionArgument[],
  TReturns extends FunctionReturns | undefined = FunctionReturns | undefined
> = Attributes & Definition & Returns<TArguments, TReturns> & { readonly arguments?: ValidArguments<TArguments>; }

// A function not defined here, by name. Without a `body`, so that a definition, which has a `name` too, cannot pass for one.
type FunctionReference = NamedReference & { readonly body?: never; }

// `RETURNS SETOF type` or `RETURNS TABLE (…)`: a set-returning function.
type FunctionReturns =
  | string
  | { readonly setOf: string; }
  | { readonly table: readonly [TableColumn, ...TableColumn[]]; }

// `boolean` when the arguments are not known one by one.
type HasOutput<TArguments extends readonly FunctionArgument[]> = number extends TArguments['length']
  ? boolean
  : [Extract<TArguments[number], { readonly mode: 'inout' | 'out'; }>] extends [never]
      ? false
      : true

// Only input arguments, `VARIADIC` included, take a default value.
type InputArgument = {
  readonly type: string;
  readonly default?: SqlText;
  readonly mode?: 'in' | 'inout';
  readonly name?: string;
}

type OutputArgument = {
  readonly mode: 'out';
  readonly type: string;
  readonly default?: never;
  // Names the result column.
  readonly name?: string;
}

/*
 * `RETURNS` can be left out when `OUT` or `INOUT` arguments give the result type; `RETURNS TABLE` excludes them.
 * `ROWS` only applies to a set-returning function.
 */
type Returns<TArguments extends readonly FunctionArgument[], TReturns extends FunctionReturns | undefined> = (boolean extends HasOutput<TArguments>
  ? { readonly returns?: FunctionReturns & TReturns; }
  : HasOutput<TArguments> extends true
    ? { readonly returns?: Exclude<FunctionReturns, { readonly table: unknown; }> & TReturns; }
    : { readonly returns: FunctionReturns & TReturns; }) & {
      readonly rows?: TReturns extends string | undefined ? never : number;
    }

// `SET parameter TO value`, or `FROM CURRENT`: the value when the function is created.
type SettingValue = boolean | number | string | readonly string[] | { readonly fromCurrent: true; }

// `RETURN expression`, or `BEGIN ATOMIC … END`.
type SqlBody = { readonly beginAtomic: readonly SqlText[]; } | { readonly return: SqlText; }

type TableColumn = { readonly name: string; readonly type: string; }

// The arguments, or the message an invalid list fails with.
type ValidArguments<TArguments extends readonly FunctionArgument[]> = CheckArguments<TArguments> extends string ? CheckArguments<TArguments> : TArguments

type VariadicArgument = {
  readonly mode: 'variadic';
  // An array type, or `"any"`.
  readonly type: string;
  readonly default?: SqlText;
  readonly name?: string;
}

// Registered, so that every copy of this module recognizes the definitions of the others.
const PG_FUNCTION = Symbol.for('drizzle-pg-extended:pgFunction')

type PgFunctionDefinition<
  TArguments extends readonly FunctionArgument[] = readonly FunctionArgument[],
  TReturns extends FunctionReturns | undefined = FunctionReturns | undefined
> = FunctionOptions<TArguments, TReturns> & {
  readonly name: string;
  readonly [PG_FUNCTION]: true;
}

function isPgFunctionDefinition(value: unknown): value is PgFunctionDefinition {
  return typeof value === 'object' && value !== null && Object.hasOwn(value, PG_FUNCTION)
}

// Spread on a type parameter, the options keep their type, which spreading `FunctionOptions` itself loses.
function named<TOptions extends object>(options: TOptions, name: string) {
  return { ...options, name, [PG_FUNCTION]: true as const }
}

/**
 * Defines a Postgres function (`CREATE FUNCTION`, PostgreSQL 18).
 * Functions of the same name are overloads when their input argument types differ.
 */
function pgFunction<
  const TArguments extends readonly FunctionArgument[] = readonly [],
  const TReturns extends FunctionReturns | undefined = undefined
>(name: string, options: FunctionOptions<TArguments, TReturns>): PgFunctionDefinition<TArguments, TReturns> {
  validateFunction(name, options)

  const definition: PgFunctionDefinition<TArguments, TReturns> = named(frozenCopy(options), name)

  // Frozen in place: the `Readonly` type that `Object.freeze()` returns loses the optional properties of the options.
  Object.freeze(definition)

  return definition
}

const VOLATILITIES = new Set(['immutable', 'stable', 'volatile'])
const SECURITIES = new Set(['definer', 'invoker'])
const PARALLEL_MODES = new Set(['restricted', 'safe', 'unsafe'])


// `{ setOf }` and `{ table }` return a set of rows.
function isSetReturning(returns: unknown): returns is UnknownRecord {
  return isRecord(returns) && ('setOf' in returns || 'table' in returns)
}


function validateAttributes(options: UnknownRecord, label: string) {
  if (options.schema !== undefined) {
    assertIdentifier(options.schema, `${label} schema`)
  }

  validateTransforms(options.transforms, `${label} transforms`)
  validateScalarOptions(options, label)
  validateSupport(options.support, `${label} support`)
  validateSettings(options.set, `${label} set`)
  validateExecute(options.execute, `${label} execute`)
}

function validateDefinition(options: UnknownRecord, label: string) {
  const { body, language } = options

  if (isSqlText(body)) {
    assertText(language, `${label} language`)

    return
  }

  if (!isRecord(body)) {
    fail(`${label} body`, 'must be a string, a sql`` template, { file, symbol? }, { return } or { beginAtomic }')
  }

  if ('return' in body || 'beginAtomic' in body) {
    validateSqlBody(body, language, label)

    return
  }

  validateObjectFileBody(body, language, label)
}

function validateExecute(execute: unknown, label: string) {
  if (execute === undefined) {
    return
  }

  if (!Array.isArray(execute)) {
    fail(label, 'must list role names')
  }

  for (const [index, role] of (execute as unknown[]).entries()) {
    validateRole(role, `${label}[${index}]`)
  }

  const roles = new Set(execute)

  if (roles.size !== execute.length) {
    fail(label, `lists a role twice: ${execute.join(', ')}`)
  }
}


// Checks what the types cannot, and what a caller without them may get wrong.
function validateFunction(name: unknown, options: unknown) {
  assertIdentifier(name, 'pgFunction name')

  const label = `pgFunction('${name}')`

  if (!isRecord(options)) {
    fail(label, 'options must be an object')
  }

  validateArguments(options.arguments, label)
  validateReturns(options, hasOutputArguments(options.arguments), label)
  validateDefinition(options, label)
  validateAttributes(options, label)
}

// `{ file, symbol? }`: the function is compiled in a shared library, which only language c loads.
function validateObjectFileBody(body: UnknownRecord, language: unknown, label: string) {
  if (typeof language !== 'string' || language.toLowerCase() !== 'c') {
    fail(`${label} body`, `as { file, symbol? } needs language c, got ${JSON.stringify(language)}`)
  }

  assertText(body.file, `${label} body.file`)

  if (body.symbol !== undefined) {
    assertText(body.symbol, `${label} body.symbol`)
  }
}

function validateReturns(options: UnknownRecord, hasOutput: boolean, label: string) {
  const { returns, rows } = options

  failOnFirst([
    { isBroken: returns === undefined && !hasOutput, label: `${label} returns`, message: 'is required without OUT or INOUT arguments' },
    { isBroken: hasOutput && isRecord(returns) && 'table' in returns, label: `${label} returns.table`, message: 'cannot be used with OUT or INOUT arguments' },
  ])
  validateReturnType(returns, `${label} returns`)

  if (rows !== undefined && !isSetReturning(returns)) {
    fail(`${label} rows`, 'only applies to a set-returning function')
  }

  assertOptionalPositive(rows, `${label} rows`)
}

// Without `returns`, the OUT or INOUT arguments give the result type.
function validateReturnType(returns: unknown, label: string) {
  if (returns === undefined) {
    return
  }

  if (typeof returns === 'string') {
    assertNotBlank(returns, label)

    return
  }

  if (!isSetReturning(returns)) {
    fail(label, 'must be a type, { setOf } or { table }')
  }

  if ('setOf' in returns) {
    assertText(returns.setOf, `${label}.setOf`)
  } else {
    validateTableColumns(returns.table, `${label}.table`)
  }
}

// PUBLIC is not a role: it stands for every role.
function validateRole(role: unknown, label: string) {
  assertIdentifier(role, label)

  if (role.toLowerCase() === 'public') {
    fail(label, 'cannot be public: leave execute out to keep the privileges of PUBLIC')
  }
}

// The options whose value is a boolean, a keyword or a number.
function validateScalarOptions(options: UnknownRecord, label: string) {
  assertOptionalBoolean(options.orReplace, `${label} orReplace`)
  assertOptionalBoolean(options.window, `${label} window`)
  assertOptionalBoolean(options.leakproof, `${label} leakproof`)
  assertOptionalBoolean(options.strict, `${label} strict`)
  assertOptionalOneOf(options.volatility, VOLATILITIES, `${label} volatility`)
  assertOptionalOneOf(options.security, SECURITIES, `${label} security`)
  assertOptionalOneOf(options.parallel, PARALLEL_MODES, `${label} parallel`)
  assertOptionalPositive(options.cost, `${label} cost`)
}

function validateSettings(settings: unknown, label: string) {
  if (settings === undefined) {
    return
  }

  assertRecord(settings, label)

  for (const [parameter, value] of Object.entries(settings)) {
    // `Number.isFinite()` is false for anything but a number.
    const isScalar = typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value !== '')
    const isList = Array.isArray(value) && value.length > 0 && (value as unknown[]).every((item) => {
      return typeof item === 'string' && item !== ''
    })
    const isFromCurrent = isRecord(value) && value.fromCurrent === true

    assertNotBlank(parameter, `${label} parameter`)

    if (!isScalar && !isList && !isFromCurrent) {
      fail(`${label}.${parameter}`, `must be a value, a list of values or { fromCurrent: true }, got ${JSON.stringify(value)}`)
    }
  }
}

function validateSqlBody(body: UnknownRecord, language: unknown, label: string) {
  if (language !== undefined && (typeof language !== 'string' || language.toLowerCase() !== 'sql')) {
    fail(`${label} body`, `as { return } or { beginAtomic } needs language sql, got ${JSON.stringify(language)}`)
  }

  if ('return' in body) {
    assertSqlText(body.return, `${label} body.return`)

    return
  }

  if (!Array.isArray(body.beginAtomic) || !(body.beginAtomic as unknown[]).every(isSqlText)) {
    fail(`${label} body.beginAtomic`, 'must be an array of strings or sql`` templates')
  }
}

function validateSupport(support: unknown, label: string) {
  if (support === undefined || isPgFunctionDefinition(support)) {
    return
  }

  if (isRecord(support) && support.body !== undefined) {
    fail(label, 'must be a pgFunction definition or a { name, schema? } reference')
  }

  assertReference(support, label)
}

function validateTableColumns(columns: unknown, label: string) {
  if (!Array.isArray(columns) || columns.length === 0) {
    fail(label, 'must list at least one column')
  }

  for (const [index, column] of (columns as unknown[]).entries()) {
    assertRecord(column, `${label}[${index}]`)

    assertIdentifier(column.name, `${label}[${index}] name`)
    assertText(column.type, `${label}[${index}] type`)
  }
}

function validateTransforms(transforms: unknown, label: string) {
  if (transforms === undefined) {
    return
  }

  if (!Array.isArray(transforms) || transforms.length === 0) {
    fail(label, 'must list at least one type')
  }

  for (const [index, type] of (transforms as unknown[]).entries()) {
    assertText(type, `${label}[${index}]`)
  }
}

export { isPgFunctionDefinition, pgFunction }
export type { FunctionArgument, FunctionOptions, FunctionReference, FunctionReturns, PgFunctionDefinition, SettingValue, SqlBody, TableColumn }

import { dollarQuote, qualifiedName, quoteIdentifier, quoteLiteral, renderSqlText } from './sql-text.ts'

import type { SqlText } from './definition-checks.ts'
import type { FunctionArgument, FunctionReturns, PgFunctionDefinition, SettingValue, SqlBody } from './pg-function.ts'

// Types, languages and parameter names are SQL, written as they are.

function renderArgument({ name, default: fallback, mode, type }: FunctionArgument) {
  return [
    mode?.toUpperCase(),
    name === undefined ? undefined : quoteIdentifier(name),
    type,
    fallback === undefined ? undefined : `DEFAULT ${renderSqlText(fallback)}`,
  ]
    .filter((part) => {
      return part !== undefined
    })
    .join(' ')
}

function renderReturns(returns: FunctionReturns | undefined) {
  if (returns === undefined) {
    return []
  }

  if (typeof returns === 'string') {
    return [`RETURNS ${returns}`]
  }

  if ('setOf' in returns) {
    return [`RETURNS SETOF ${returns.setOf}`]
  }

  return [`RETURNS TABLE (${returns.table.map(({ name, type }) => {
    return `${quoteIdentifier(name)} ${type}`
  }).join(', ')})`]
}

function renderSetting(parameter: string, value: SettingValue) {
  if (typeof value === 'object' && 'fromCurrent' in value) {
    return `SET ${parameter} FROM CURRENT`
  }

  const values = typeof value === 'object' ? value : [value]

  return `SET ${parameter} TO ${values.map((item) => {
    return typeof item === 'string' ? quoteLiteral(item) : String(item)
  }).join(', ')}`
}

// Each statement ends with one `;`. The lookbehind starts a match only at the first `;` of a run.
function renderStatement(statement: SqlText) {
  return `  ${renderSqlText(statement).trim().replace(/(?<!;);+$/u, '')};`
}

// For `c` and `internal`, the definition is an object file or a function name: a plain literal, without line breaks.
const NAMED_DEFINITION_LANGUAGES = new Set(['c', 'internal'])

// `CREATE [OR REPLACE] FUNCTION …;`
function createFunctionSql(definition: PgFunctionDefinition) {
  return renderCreate(definition, definition.orReplace === true)
}

function dropFunctionSql(definition: PgFunctionDefinition) {
  return `DROP FUNCTION IF EXISTS ${functionSignature(definition)};`
}

function functionSignature(definition: PgFunctionDefinition) {
  return `${qualifiedName(definition.name, definition.schema)}(${inputTypes(definition).join(', ')})`
}

function grantExecuteSql(definition: PgFunctionDefinition, role: string) {
  return `GRANT EXECUTE ON FUNCTION ${functionSignature(definition)} TO ${quoteIdentifier(role)};`
}

// Postgres identifies a function by its name and input argument types: `OUT` arguments are left out.
function inputTypes({ arguments: functionArguments = [] }: PgFunctionDefinition) {
  return functionArguments.filter(({ mode }) => {
    return mode !== 'out'
  }).map(({ type }) => {
    return type
  })
}

// Only the attributes the definition sets: Postgres gives the others their default.
function renderAttributes(definition: PgFunctionDefinition) {
  const { cost, language, leakproof, parallel, rows, security, set = {}, strict, support, transforms, volatility, window } = definition
  const leakproofKeyword = leakproof === true ? 'LEAKPROOF' : 'NOT LEAKPROOF'
  const strictKeyword = strict === true ? 'STRICT' : 'CALLED ON NULL INPUT'

  return [
    language === undefined ? undefined : `LANGUAGE ${language}`,
    transforms === undefined
      ? undefined
      : `TRANSFORM ${transforms.map((type) => {
        return `FOR TYPE ${type}`
      }).join(', ')}`,
    window === true ? 'WINDOW' : undefined,
    volatility?.toUpperCase(),
    leakproof === undefined ? undefined : leakproofKeyword,
    strict === undefined ? undefined : strictKeyword,
    security === undefined ? undefined : `SECURITY ${security.toUpperCase()}`,
    parallel === undefined ? undefined : `PARALLEL ${parallel.toUpperCase()}`,
    cost === undefined ? undefined : `COST ${cost}`,
    rows === undefined ? undefined : `ROWS ${rows}`,
    support === undefined ? undefined : `SUPPORT ${qualifiedName(support.name, support.schema)}`,
    ...Object.entries(set).map(([parameter, value]) => {
      return renderSetting(parameter, value)
    }),
  ].filter((attribute) => {
    return attribute !== undefined
  })
}

function renderBody(
  body: SqlBody | SqlText | { readonly file: string; readonly symbol?: string; },
  language: string | undefined,
) {
  if (typeof body === 'string' || !('file' in body || 'return' in body || 'beginAtomic' in body)) {
    const definition = renderSqlText(body).trim()

    return NAMED_DEFINITION_LANGUAGES.has(language?.toLowerCase() ?? '')
      ? `AS ${quoteLiteral(definition)}`
      : `AS ${dollarQuote(definition)}`
  }

  if ('file' in body) {
    return `AS ${[body.file, body.symbol].filter((part) => {
      return part !== undefined
    }).map((part) => {
      return quoteLiteral(part)
    }).join(', ')}`
  }

  if ('return' in body) {
    return `RETURN ${renderSqlText(body.return).trim()}`
  }

  return ['BEGIN ATOMIC', ...body.beginAtomic.map((statement) => {
    return renderStatement(statement)
  }), 'END'].join('\n')
}

function renderCreate(definition: PgFunctionDefinition, shouldReplace: boolean) {
  const { name, arguments: functionArguments = [], body, language, returns, schema } = definition

  return `${[
    `CREATE ${shouldReplace ? 'OR REPLACE ' : ''}FUNCTION ${qualifiedName(name, schema)}(${functionArguments.map((argument) => {
      return renderArgument(argument)
    }).join(', ')})`,
    ...renderReturns(returns),
    ...renderAttributes(definition),
    renderBody(body, language),
  ].join('\n')};`
}

/*
 * What `CREATE OR REPLACE` cannot change besides the name and input types: the modes, names, defaults and output
 * types of the arguments, the return type, and whether it is a window function.
 */
function replaceableSignature({ arguments: functionArguments = [], returns, window }: PgFunctionDefinition) {
  // eslint-disable-next-line unicorn/name-replacements -- Key of the signatures saved in the migrations.
  return JSON.stringify({ args: functionArguments.map((argument) => {
    return renderArgument(argument)
  }), returns: renderReturns(returns), window: window === true })
}

// `CREATE OR REPLACE FUNCTION …;`, whatever `orReplace` says.
function replaceFunctionSql(definition: PgFunctionDefinition) {
  return renderCreate(definition, true)
}

function revokeExecuteSql(definition: PgFunctionDefinition, role: string) {
  return `REVOKE EXECUTE ON FUNCTION ${functionSignature(definition)} FROM ${quoteIdentifier(role)};`
}

// `PUBLIC` may call a function from its creation.
function revokePublicExecuteSql(definition: PgFunctionDefinition) {
  return `REVOKE EXECUTE ON FUNCTION ${functionSignature(definition)} FROM PUBLIC;`
}

export { createFunctionSql, dropFunctionSql, grantExecuteSql, inputTypes, replaceableSignature, replaceFunctionSql, revokeExecuteSql, revokePublicExecuteSql }

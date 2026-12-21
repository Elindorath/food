import { Client, types } from 'pg'

import { decimalParameterEncoders } from './columns/decimal-columns.ts'
import { rangeParameterEncoders } from './columns/range-columns.ts'
import { temporalParameterEncoders } from './columns/temporal-columns.ts'

const parameterEncoders = [...temporalParameterEncoders, ...rangeParameterEncoders, ...decimalParameterEncoders]

type TypeParser = (text: string) => unknown

type TypeParsers = { getTypeParser: (oid: number, format?: 'binary' | 'text') => TypeParser; }

/** `value` as Postgres reads it when one of {@link parameterEncoders} formats it, unchanged otherwise. */
function encodeParameter(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((element) => {
      return encodeParameter(element)
    })
  }

  for (const encode of parameterEncoders) {
    const encoded = encode(value)

    if (encoded !== undefined) {
      return encoded
    }
  }

  return value
}

function isPlainObject(value: unknown): value is { [key: string]: unknown; } {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
}

function isTypeParsers(value: unknown): value is TypeParsers {
  return typeof value === 'object' && value !== null && 'getTypeParser' in value && typeof value.getTypeParser === 'function'
}

const JSON_TYPES: ReadonlySet<number> = new Set([types.builtins.JSON, types.builtins.JSONB])

const keepText: TypeParser = (text) => {
  return text
}

/**
 * Client whose queries encode their parameters with {@link encodeParameter}, and leave JSON results as text. Drizzle
 * passes the values second; other callers may put them in a plain config object. Submittables, such as cursors, are
 * left as they are.
 */
class PostgresClient extends Client {

  // One implementation for every overload of `Client.query`, whose arguments are forwarded as received.
  public override query(...queryArguments: unknown[]): never {
    const [config, values, ...rest] = queryArguments
    const encodedValues = Array.isArray(values)
      ? values.map((value) => {
          return encodeParameter(value)
        })
      : values

    const query = super.query.bind(this) as (...forwardedArguments: unknown[]) => unknown

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- `never` matches the result of every overload.
    return query(adaptConfig(config), encodedValues, ...rest) as never
  }

}

/** `config` with its values encoded and its JSON results left as text, unchanged when it is a submittable. */
function adaptConfig(config: unknown): unknown {
  if (typeof config === 'string') {
    return { text: config, types: withJsonAsText(undefined) }
  }

  if (!isPlainObject(config)) {
    return config
  }

  return {
    ...config,
    ...(Array.isArray(config.values) && { values: config.values.map((element) => {
      return encodeParameter(element)
    }) }),
    types: withJsonAsText(config.types),
  }
}

/*
 * The SQL helpers parse JSON themselves, keeping the digits of numbers a `number` can't hold exactly.
 * Drizzle's JSON columns parse the text too.
 */
function withJsonAsText(parsers: unknown): TypeParsers {
  const parserOf: TypeParsers['getTypeParser'] = isTypeParsers(parsers)
    ? parsers.getTypeParser.bind(parsers)
    : types.getTypeParser

  return {
    getTypeParser: (oid, format) => {
      return JSON_TYPES.has(oid) ? keepText : parserOf(oid, format)
    },
  }
}

export { encodeParameter, parameterEncoders, PostgresClient }

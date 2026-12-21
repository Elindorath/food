import BigNumber from 'bignumber.js'

/** Number of a JSON text that a `number` can't hold exactly, with its digits. */
class JsonNumber {

  public readonly source: string

  public constructor(source: string) {
    this.source = source
  }

}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

function isObject(value: unknown): value is { [key: string]: unknown; } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `value`, a JSON array: its text, or the array node-postgres parsed. */
function jsonArray(value: unknown): unknown[] {
  const parsed = typeof value === 'string' ? parseJson(value) : value

  if (!isArray(parsed)) {
    throw new TypeError('Expected a JSON array')
  }

  return parsed
}

/** `value`, a JSON object: its text, or the object node-postgres parsed. */
function jsonObject(value: unknown): { [key: string]: unknown; } {
  const parsed = typeof value === 'string' ? parseJson(value) : value

  if (!isObject(parsed)) {
    throw new TypeError('Expected a JSON object')
  }

  return parsed
}

/**
 * `JSON.parse(text)`, except for numbers a `number` can't hold exactly, parsed as a {@link JsonNumber}. PostgreSQL
 * writes `numeric` and `bigint` values in JSON as numbers: their decoders read the digits.
 */
function parseJson(text: string): unknown {
  return JSON.parse(text, (_key, value: unknown, context?: { source: string; }) => {
    if (typeof value !== 'number' || context === undefined) {
      return value
    }

    const digits = new BigNumber(context.source)

    return digits.isEqualTo(value) ? value : new JsonNumber(context.source)
  })
}

/** `value` as `JSON.parse` returns it: each {@link JsonNumber} as the closest `number`. */
function standardJson(value: unknown): unknown {
  if (value instanceof JsonNumber) {
    return Number(value.source)
  }

  if (Array.isArray(value)) {
    return value.map((element) => {
      return standardJson(element)
    })
  }

  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, element]) => {
      return [key, standardJson(element)]
    }))
  }

  return value
}

export { jsonArray, JsonNumber, jsonObject, parseJson, standardJson }

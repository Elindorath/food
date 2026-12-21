import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf, TextValue } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type ConcatValue = string | SQLWrapper

/** `V`, with `never` for the values inside `distinct()`. */
type ConcatValues<V extends ConcatValue[]> = {
  [K in keyof V]: V[K] extends Distinct ? never : V[K]
}

type TextValues<V extends ConcatValue[]> = { [K in keyof V]: TextValue<V[K]> }

/**
 * `concat(value [, ...])`, the values written as text one after the other.
 *
 * Unlike `||`, `NULL` values are skipped: the result is never `NULL`.
 * Expressions are written as PostgreSQL outputs them as text: `true` as `t`, dates in the session `DateStyle`.
 * Strings are sent as `text` parameters: PostgreSQL can't infer the type of a parameter passed to `concat`.
 *
 * @example
 * concat(t.firstName, ' ', t.lastName) // concat("t"."first_name", $1::text, "t"."last_name")
 */
function concat<V extends [ConcatValue, ...ConcatValue[]]>(
  ...values: ConcatValues<V>
): SQL<string>
function concat(...values: ConcatValue[]): SQL<string> {
  return sql<string>`concat(${concatArguments(values)})`
}

/** `values`, separated by commas, with strings sent as `text` parameters. */
function concatArguments(values: readonly ConcatValue[]): SQL {
  return sql.join(values.map((value) => {
    return textOperand(value)
  }), sql.raw(', '))
}

/**
 * `(value || value [|| ...])`, the text values one after the other, `NULL` when one of them is.
 *
 * Unlike `concat()`, `||` on text is immutable: it can be part of an index expression.
 * Strings are sent as `text` parameters.
 *
 * @example
 * textConcat(t.firstName, ' ', t.lastName) // ("t"."first_name" || $1::text || "t"."last_name")
 */
function textConcat<V extends [ConcatValue, ConcatValue, ...ConcatValue[]]>(
  ...values: TextValues<V>
): SQL<string | Extract<ElementOf<V[number]>, null>>
function textConcat(...values: ConcatValue[]): SQL {
  return sql`(${sql.join(values.map((value) => {
    return textOperand(value)
  }), sql.raw(' || '))})`
}

function textOperand(value: ConcatValue): SQLWrapper {
  return typeof value === 'string' ? sql`${value}::text` : value
}

export { concat, concatArguments, textConcat }
export type { ConcatValue, ConcatValues }

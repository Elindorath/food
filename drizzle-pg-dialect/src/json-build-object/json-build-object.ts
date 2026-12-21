import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { jsonValueDecoder } from '../expression/expression.ts'
import type { Decoder, ElementOf } from '../expression/expression.ts'
import { jsonObject } from '../parse-json/parse-json.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type JsonBuiltObject<S> = { [K in keyof S]: ElementOf<S[K]> }

type JsonShape = { [key: string]: SQLWrapper; }

/** `S`, with `never` for the values inside `distinct()`. */
type ShapeArgument<S> = {
  [K in keyof S]: S[K] extends Distinct ? never : S[K]
}

/**
 * `json_build_object(key, value [, ...])`, with the keys and values of `shape`.
 *
 * Values are SQL expressions, decoded from their JSON representation as they decode themselves: a number a
 * JavaScript `number` can't hold exactly, such as a `numeric` or a `bigint`, reaches its decoder as its text.
 * PostgreSQL accepts at most 50 keys.
 *
 * @example
 * jsonBuildObject({ id: t.id, title: t.title }) // json_build_object('id', "t"."id", 'title', "t"."title")
 * jsonAgg(jsonBuildObject({ id: t.id })).orderBy(t.position) // json_agg(json_build_object('id', "t"."id") order by ...)
 */
function jsonBuildObject<S extends JsonShape>(
  shape: ShapeArgument<S>
): SQL<JsonBuiltObject<S>>
function jsonBuildObject(shape: JsonShape): SQL {
  const properties = Object.entries(shape).map(
    ([key, value]) => {
      return sql`${keyLiteral(key)}, ${value}`
    }
  )

  return sql`json_build_object(${sql.join(properties, sql.raw(', '))})`.mapWith(
    objectDecoder(shape)
  )
}

/** `key` as an SQL string literal: PostgreSQL can't infer the type of a parameter passed to `json_build_object`. */
function keyLiteral(key: string): SQL {
  return sql.raw(`'${key.replaceAll("'", "''")}'`)
}

function objectDecoder(shape: JsonShape): Decoder<unknown> {
  const decoders = Object.entries(shape).map(
    ([key, value]) => {
      return [key, jsonValueDecoder(value)] as const
    }
  )

  return (object) => {
    const parsed = jsonObject(object)

    return Object.fromEntries(
      decoders.map(([key, decode]) => {
        return [key, decode(parsed[key])]
      })
    )
  }
}

export { jsonBuildObject }
export type { JsonBuiltObject }

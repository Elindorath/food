import { arrayAggregate } from '../aggregate/aggregate.ts'
import type {
  AggregateSQL,
  DistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import type { ElementOf } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** `NULL` when no row is aggregated. Array input expressions produce a multidimensional array. */
type ArrayAggResult<T> = SQL<T[] | null>

/** Reads a PostgreSQL array literal, nested arrays included, from a position that moves along it. */
class ArrayLiteralParser {

  private readonly literal: string

  private position: number

  public constructor(literal: string) {
    this.literal = literal
    // Skips the `[lower:upper]=` dimensions prefix of arrays not starting at index 1.
    this.position = literal.startsWith('[') ? literal.indexOf('=') + 1 : 0
  }

  private currentChar(): string {
    const char = this.literal[this.position]

    if (char === undefined) {
      throw new SyntaxError(`Unterminated PostgreSQL array literal: ${this.literal}`)
    }

    return char
  }

  private parseElement(firstChar: string): unknown {
    switch (firstChar) {
      case '"': {
        return this.parseQuotedElement()
      }
      case '{': {
        return this.parseArray()
      }
      default: {
        return this.parseUnquotedElement()
      }
    }
  }

  private parseQuotedElement(): string {
    let element = ''

    this.position += 1

    while (this.literal[this.position] !== '"') {
      if (this.literal[this.position] === '\\') {
        this.position += 1
      }

      element += this.currentChar()
      this.position += 1
    }

    this.position += 1

    return element
  }

  private parseUnquotedElement(): string | null {
    const start = this.position

    while (
      this.position < this.literal.length
      && this.literal[this.position] !== ','
      && this.literal[this.position] !== '}'
    ) {
      this.position += 1
    }

    const element = this.literal.slice(start, this.position)

    return element === 'NULL' ? null : element
  }

  /** The array that starts at the position, which moves past its end. */
  public parseArray(): unknown[] {
    const elements: unknown[] = []

    this.position += 1

    while (this.literal[this.position] !== '}') {
      const char = this.currentChar()

      if (char === ',') {
        this.position += 1
      } else {
        elements.push(this.parseElement(char))
      }
    }

    this.position += 1

    return elements
  }

}

/**
 * `array_agg([DISTINCT] expression [ORDER BY ...])`,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * @example
 * arrayAgg(t.title) // array_agg("t"."title")
 * arrayAgg(distinct(t.title)).orderBy(t.title) // array_agg(distinct "t"."title" order by "t"."title")
 * arrayAgg(t.title).orderBy(desc(t.createdAt)).filter(isNull(t.deletedAt))
 * // array_agg("t"."title" order by "t"."created_at" desc) filter (where "t"."deleted_at" is null)
 * arrayAgg(t.title).over(w => w.partitionBy(t.authorId).orderBy(t.createdAt).rows(unboundedPreceding))
 * // array_agg("t"."title") over (partition by ... order by ... rows unbounded preceding)
 */
function arrayAgg<E extends SQLWrapper>(
  expression: Distinct<E>
): DistinctAggregateSQL<ArrayAggResult<ElementOf<E>>>
function arrayAgg<E extends SQLWrapper>(
  expression: E
): AggregateSQL<ArrayAggResult<ElementOf<E>>>
function arrayAgg(
  expression: SQLWrapper
):
  | AggregateSQL<ArrayAggResult<unknown>>
  | DistinctAggregateSQL<ArrayAggResult<unknown>> {
  return arrayAggregate('array_agg', expression, {
    elementDecoder: valueDecoder,

    /*
     * Drizzle's node-postgres driver leaves some array types (timestamp, date, interval, numeric), and pg the
     * arrays of unknown types (enums...), as PostgreSQL array literals.
     */
    parse: parseArrayLiteral,
  })
}

/**
 * Parses a PostgreSQL array literal, nested arrays included.
 * Unquoted `NULL` becomes `null`, other elements stay strings.
 */
function parseArrayLiteral(literal: string): unknown[] {
  const parser = new ArrayLiteralParser(literal)

  return parser.parseArray()
}

export { arrayAgg }

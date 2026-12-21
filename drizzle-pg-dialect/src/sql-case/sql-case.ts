import { bindIfParam, entityKind, isSQLWrapper, SQL, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import type {
  Decoder,
  ElementOf,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQLChunk, SQLWrapper } from 'drizzle-orm'

type Branch = { result: SQLWrapper; when: SQLChunk; }

type CaseParts = {
  branches: readonly Branch[];

  /** Decoder of the first result. */
  decoder: Decoder<unknown>;

  operand: SQLWrapper | undefined;
}

/** `CASE ... END`, `NULL` when no `WHEN` matches. `T` is the type of the results. */
type CaseSQL<T, O> = SQL<T | null> & {

  /** `ELSE result`, when no `WHEN` matches. */
  else: <E extends SQLWrapper>(result: NotDistinct<E>) => SQL<ElementOf<E> | T>;

  /** `WHEN condition` without operand, `WHEN value` with operand, after the previous branches. */
  when: When<O, CaseThen<T, O>>;
}

/** `CASE` before its first `WHEN`. */
type CaseStart<O> = {

  /** `WHEN condition` without operand, `WHEN value` with operand. */
  when: When<O, CaseThen<never, O>>;
}

/** `WHEN` waiting for its `THEN`. `T` is the type of the previous results. */
type CaseThen<T, O> = {

  /** `THEN result`. */
  then: <E extends SQLWrapper>(
    result: NotDistinct<E>
  ) => CaseSQL<ElementOf<E> | T, O>;
}

type CaseThenStep = { then: (result: SQLWrapper) => CaseExpression; }

/** Boolean, custom columns included for their `boolean` data. */
type Condition<C> = C extends Distinct
  ? never
  : TypedArgument<C, 'PgBoolean', boolean | null, boolean | null>

type NotDistinct<E> = E extends Distinct ? never : E

/** Value compared to the operand: `NULL` never equals it. */
type OperandValue<O> = NonNullable<ElementOf<O>> | SQLWrapper

/** `WHEN` of a `CASE` without operand, taking a condition, or with operand `O`, taking a value. */
type When<O, R> = [O] extends [undefined]
  ? <C extends SQLWrapper>(condition: Condition<C>) => R
  : (value: OperandValue<O>) => R

/** Every method returns a new instance. */
class CaseExpression extends SQL {

  public static override readonly [entityKind]: string = 'CaseExpression'

  private readonly parts: CaseParts

  public constructor(parts: CaseParts) {
    super([caseSql(parts)])
    this.parts = parts
    this.mapWith(parts.decoder)
  }

  public else(result: SQLWrapper): SQL {
    return caseSql(this.parts, result).mapWith(this.parts.decoder)
  }

  public when(value: unknown): CaseThenStep {
    return caseThen(this.parts.operand, this.parts, value)
  }

}

function caseSql(
  { branches, operand }: CaseParts,
  otherwise?: SQLWrapper
): SQL {
  const start = operand === undefined ? sql`case` : sql`case ${operand}`
  const whens = sql.join(
    branches.map(({ result, when }) => {
      return sql`when ${when} then ${result}`
    }),
    sql.raw(' ')
  )

  return otherwise === undefined
    ? sql`${start} ${whens} end`
    : sql`${start} ${whens} else ${otherwise} end`
}

function caseThen(
  operand: SQLWrapper | undefined,
  previous: CaseParts | undefined,
  value: unknown
): CaseThenStep {
  // Values compared to a column are encoded as the column encodes them.
  const when = operand === undefined ? searchCondition(value) : bindIfParam(value, operand)

  return {
    // eslint-disable-next-line unicorn/no-thenable -- `THEN` of SQL's `CASE`. TypeScript rejects awaiting this step.
    then: (result) => {
      return new CaseExpression({
        branches: [...(previous?.branches ?? []), { result, when }],
        decoder: previous?.decoder ?? valueDecoder(result),
        operand,
      })
    },
  }
}

/** `value`, the condition of a `WHEN` in a `CASE` without operand. */
function searchCondition(value: unknown): SQLWrapper {
  if (!isSQLWrapper(value)) {
    throw new TypeError('Expected an SQL condition: the CASE has no operand to compare values to')
  }

  return value
}

/**
 * `CASE [operand] WHEN ... THEN ... [WHEN ... THEN ...] [ELSE ...] END`.
 *
 * Without operand, each `WHEN` takes a boolean condition. With an operand, each `WHEN` takes a value of its type,
 * or an SQL expression, compared to it with `=`.
 * PostgreSQL resolves one SQL type for all results: values are decoded as the first result decodes them.
 *
 * @example
 * sqlCase().when(gt(t.priority, 3)).then(sql<'high'>`'high'`).else(sql<'low'>`'low'`)
 * // case when "t"."priority" > $1 then 'high' else 'low' end
 * sqlCase(t.status).when('draft').then(sql<'Draft'>`'Draft'`).when('published').then(sql<'Live'>`'Live'`)
 * // case "t"."status" when $1 then 'Draft' when $2 then 'Live' end
 */
function sqlCase(): CaseStart<undefined>
function sqlCase<E extends SQLWrapper>(
  operand: NotDistinct<E>
): CaseStart<E>
// The overloads type the steps that CaseExpression and caseThen implement untyped.
function sqlCase(operand?: SQLWrapper): unknown {
  return {
    when: (value: unknown): CaseThenStep => {
      return caseThen(operand, undefined, value)
    },
  }
}

export { sqlCase }
export type { CaseSQL, CaseStart, CaseThen }

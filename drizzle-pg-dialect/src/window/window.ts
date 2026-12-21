import { sql } from 'drizzle-orm'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type FrameBound<K extends FrameBoundKind = FrameBoundKind> = {
  readonly kind: K;
  readonly sql: SQL;
}

type FrameBoundKind =
  | 'currentRow'
  | 'following'
  | 'preceding'
  | 'unboundedFollowing'
  | 'unboundedPreceding'

/**
 * Number of rows or peer groups for `ROWS` and `GROUPS`.
 * Distance from the current row's ordering value for `RANGE`, e.g. SQL`interval '1 day'`.
 */
type FrameOffset = number | SQLWrapper

const unboundedPreceding: FrameBound<'unboundedPreceding'> = {
  kind: 'unboundedPreceding',
  sql: sql.raw('unbounded preceding'),
}

const currentRow: FrameBound<'currentRow'> = {
  kind: 'currentRow',
  sql: sql.raw('current row'),
}

const unboundedFollowing: FrameBound<'unboundedFollowing'> = {
  kind: 'unboundedFollowing',
  sql: sql.raw('unbounded following'),
}

type DefineFromExistingWindow = (
  window: ExistingWindow
) => WindowDefinition

type DefineWindow = (window: Window) => WindowDefinition

/**
 * Window based on a window of the query's `WINDOW` clause, whose partition is reused.
 * Its ordering is unknown here, so every frame is offered and PostgreSQL validates it.
 */
type ExistingWindow = OrderByClause & OrderedWindow<'oneExpression'>

type FrameBetweenClause<K extends FrameBoundKind> = <
  S extends Extract<K, keyof FrameEndAfter>
>(
  start: FrameBound<S>,
  end: FrameBound<Extract<K, FrameEndAfter[S]>>
) => FramedWindow

type FrameClause<K extends FrameBoundKind> = (
  start: FrameBound<Extract<K, FrameStartWithoutEnd>>
) => FramedWindow

/** `RANGE` with an offset needs exactly one `ORDER BY` expression, `GROUPS` needs at least one. */
type FrameClauses<O extends Ordering> = (O extends 'none'
  ? unknown
  : {
      groups: FrameClause<FrameBoundKind>;
      groupsBetween: FrameBetweenClause<FrameBoundKind>;
    }) & {
      range: FrameClause<RangeBoundKind<O>>;
      rangeBetween: FrameBetweenClause<RangeBoundKind<O>>;
      rows: FrameClause<FrameBoundKind>;
      rowsBetween: FrameBetweenClause<FrameBoundKind>;
    }

type FramedWindow = WindowDefinition & {
  excludeCurrentRow: () => WindowDefinition;
  excludeGroup: () => WindowDefinition;
  excludeNoOthers: () => WindowDefinition;
  excludeTies: () => WindowDefinition;
}

/** Frame ends PostgreSQL accepts after each frame start. */
type FrameEndAfter = {
  currentRow: 'currentRow' | 'following' | 'unboundedFollowing';
  following: 'following' | 'unboundedFollowing';
  preceding: Exclude<FrameBoundKind, 'unboundedPreceding'>;
  unboundedPreceding: Exclude<FrameBoundKind, 'unboundedPreceding'>;
}

/** Without `BETWEEN`, the frame ends at the current row, so it can't start after it. */
type FrameStartWithoutEnd = 'currentRow' | 'preceding' | 'unboundedPreceding'

type OrderByClause = {
  orderBy: ((expression: SQLWrapper) => OrderedWindow<'oneExpression'>) & ((
    ...expressions: [SQLWrapper, SQLWrapper, ...SQLWrapper[]]
  ) => OrderedWindow<'severalExpressions'>);
}

type OrderedWindow<O extends Ordering> = FrameClauses<O>
  & WindowDefinition

type Ordering = 'none' | 'oneExpression' | 'severalExpressions'

/**
 * `OVER ()` or `OVER (...)`.
 * With a window name from the query's `WINDOW` clause: `OVER window_name` or `OVER (window_name ...)`.
 */
type Over<R> = {
  (define?: DefineWindow): R;
  (windowName: string, define?: DefineFromExistingWindow): R;
}

type PartitionedWindow = OrderByClause & OrderedWindow<'none'>

type RangeBoundKind<O extends Ordering> = O extends 'oneExpression'
  ? FrameBoundKind
  : 'currentRow' | 'unboundedFollowing' | 'unboundedPreceding'

type Window = PartitionedWindow & {
  partitionBy: (
    ...expressions: [SQLWrapper, ...SQLWrapper[]]
  ) => PartitionedWindow;
}

type WindowDefinition = SQLWrapper

/** Clauses are appended in call order: the exposed types only allow SQL order. */
class WindowBuilder implements SQLWrapper {

  private readonly clauses: readonly SQL[]

  public constructor(clauses: readonly SQL[]) {
    this.clauses = clauses
  }

  private with(clause: SQL): WindowBuilder {
    return new WindowBuilder([...this.clauses, clause])
  }

  public excludeCurrentRow(): WindowBuilder {
    return this.with(sql`exclude current row`)
  }

  public excludeGroup(): WindowBuilder {
    return this.with(sql`exclude group`)
  }

  public excludeNoOthers(): WindowBuilder {
    return this.with(sql`exclude no others`)
  }

  public excludeTies(): WindowBuilder {
    return this.with(sql`exclude ties`)
  }

  public getSQL(): SQL {
    return sql.join([...this.clauses], sql.raw(' '))
  }

  public groups(start: FrameBound): WindowBuilder {
    return this.with(sql`groups ${start.sql}`)
  }

  public groupsBetween(start: FrameBound, end: FrameBound): WindowBuilder {
    return this.with(sql`groups between ${start.sql} and ${end.sql}`)
  }

  public orderBy(...expressions: SQLWrapper[]): WindowBuilder {
    return this.with(sql`order by ${sql.join(expressions, sql.raw(', '))}`)
  }

  public partitionBy(...expressions: SQLWrapper[]): WindowBuilder {
    return this.with(sql`partition by ${sql.join(expressions, sql.raw(', '))}`)
  }

  public range(start: FrameBound): WindowBuilder {
    return this.with(sql`range ${start.sql}`)
  }

  public rangeBetween(start: FrameBound, end: FrameBound): WindowBuilder {
    return this.with(sql`range between ${start.sql} and ${end.sql}`)
  }

  public rows(start: FrameBound): WindowBuilder {
    return this.with(sql`rows ${start.sql}`)
  }

  public rowsBetween(start: FrameBound, end: FrameBound): WindowBuilder {
    return this.with(sql`rows between ${start.sql} and ${end.sql}`)
  }

}

/** `OVER` builder whose clause is passed to `wrap`, e.g. to append it to a window function call. */
function createOver<R>(wrap: (over: SQL) => R): Over<R> {
  return (
    windowNameOrDefine?: string | DefineWindow,
    define?: DefineFromExistingWindow
  ) => {
    return wrap(overSql(windowNameOrDefine, define))
  }
}

function following(offset: FrameOffset): FrameBound<'following'> {
  return { kind: 'following', sql: sql`${frameOffsetSql(offset)} following` }
}

/** Numbers are inlined so PostgreSQL types them as numeric constants rather than untyped parameters. */
function frameOffsetSql(offset: FrameOffset): SQL {
  if (typeof offset !== 'number') {
    return sql`${offset}`
  }

  if (!Number.isFinite(offset) || offset < 0) {
    throw new RangeError(
      `Window frame offset must be a finite non-negative number, got ${offset}`
    )
  }

  return sql.raw(String(offset))
}

function preceding(offset: FrameOffset): FrameBound<'preceding'> {
  return { kind: 'preceding', sql: sql`${frameOffsetSql(offset)} preceding` }
}

/**
 * @example
 * overClause(w => w.partitionBy(t.a).orderBy(desc(t.b)).rowsBetween(preceding(2), currentRow))
 * // over (partition by ... order by ... desc rows between 2 preceding and current row)
 */
const overClause: Over<SQL> = createOver((over) => {
  return over
})

function overSql(
  windowNameOrDefine: string | DefineWindow | undefined,
  define: DefineFromExistingWindow | undefined
): SQL {
  if (windowNameOrDefine === undefined) {
    return sql`over ()`
  }

  if (typeof windowNameOrDefine !== 'string') {
    return sql`over (${windowNameOrDefine(new WindowBuilder([])).getSQL()})`
  }

  // Drizzle's PgDialect doesn't escape double quotes in identifiers.
  const windowName = sql.raw(`"${windowNameOrDefine.replaceAll('"', '""')}"`)

  return define === undefined
    ? sql`over ${windowName}`
    : sql`over (${define(new WindowBuilder([windowName])).getSQL()})`
}

export { createOver, currentRow, following, overClause, preceding, unboundedFollowing, unboundedPreceding }
export type { DefineFromExistingWindow, DefineWindow, ExistingWindow, FrameBound, FramedWindow, FrameOffset, OrderedWindow, Over, PartitionedWindow, Window, WindowDefinition }

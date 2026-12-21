import { sql } from 'drizzle-orm'

import type { SQL, SQLWrapper } from 'drizzle-orm'

class Distinct<TExpression extends SQLWrapper = SQLWrapper>
implements SQLWrapper {

  public readonly expression: TExpression

  public constructor(expression: TExpression) {
    this.expression = expression
  }

  public getSQL(): SQL {
    return sql`distinct ${this.expression}`
  }

  public shouldOmitSQLParens(): boolean {
    return true
  }

}

/** `DISTINCT expression`, as the argument of an aggregate. */
function distinct<TExpression extends SQLWrapper>(
  expression: TExpression
): Distinct<TExpression> {
  return new Distinct(expression)
}

function isDistinct(value: SQLWrapper): value is Distinct {
  return value instanceof Distinct
}

export { Distinct, distinct, isDistinct }

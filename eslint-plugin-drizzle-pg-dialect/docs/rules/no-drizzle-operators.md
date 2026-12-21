# Disallow the operators, aggregates and sort keys of drizzle-orm, which the dialect replaces (`drizzle-pg-dialect/no-drizzle-operators`)

## Rule details

drizzle-orm's operators don't check the types of their operands, its aggregates don't decode `avg`, `sum`, `min` and `max` of an SQL expression and have neither `filter()` nor `over()`, and its sort keys don't place NULL values. drizzle-pg-dialect replaces each of them.

The rule reports their imports from `drizzle-orm` and its subpaths, and their reads on a namespace import.

| drizzle-orm | drizzle-pg-dialect |
| --- | --- |
| `eq`, `ne`, `lt`, `lte`, `gt`, `gte`, `between`, `notBetween` | `comparison/comparison` |
| `inArray`, `notInArray` | `eqAny`, `neAll` of `eq-any/eq-any` |
| `like`, `notLike`, `ilike`, `notIlike` | `like/like` |
| `arrayContains`, `arrayContained`, `arrayOverlaps` | `array-operators/array-operators` |
| `exists`, `notExists` | `exists/exists` |
| `and`, `or`, `not` | `logical/logical` |
| `isNull`, `isNotNull` | `is-null/is-null` |
| `count`, `avg`, `sum` | `count/count`, `avg/avg`, `sum/sum` |
| `countDistinct`, `avgDistinct`, `sumDistinct` | `count(distinct(…))`, `avg(distinct(…))`, `sum(distinct(…))`, with `distinct/distinct` |
| `max`, `min` | `min-max/min-max` |
| `asc`, `desc` | `asc-desc/asc-desc` |

Examples of **incorrect** code:

```ts title="Incorrect"
import { eq } from 'drizzle-orm'
import { inArray } from 'drizzle-orm/sql/expressions/conditions'
import * as orm from 'drizzle-orm'

export const key = orm.asc
```

Examples of **correct** code:

```ts title="Correct"
import { sql } from 'drizzle-orm'
import { eq } from 'drizzle-pg-dialect/comparison/comparison'
```

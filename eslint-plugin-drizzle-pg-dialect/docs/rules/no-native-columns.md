# Disallow the date, time and numeric columns of drizzle-orm, which read raw strings (`drizzle-pg-dialect/no-native-columns`)

## Rule details

The `timestamp`, `date`, `time`, `interval`, `numeric` and `decimal` columns of `drizzle-orm/pg-core` read raw strings. drizzle-pg-dialect replaces them with columns that map to Temporal or BigNumber.

| drizzle-orm/pg-core | drizzle-pg-dialect |
| --- | --- |
| `timestamp` | `instant` of `columns/temporal-columns` |
| `date` | `plainDate` of `columns/temporal-columns` |
| `time` | `plainTime` of `columns/temporal-columns` |
| `interval` | `duration` of `columns/temporal-columns` |
| `numeric`, `decimal` | `decimal` of `columns/decimal-columns` |

The rule reports their imports from `drizzle-orm/pg-core` and its `columns` subpaths, and their reads on a namespace import.

Examples of **incorrect** code:

```ts title="Incorrect"
import { timestamp } from 'drizzle-orm/pg-core'
import { numeric } from 'drizzle-orm/pg-core/columns/numeric'
import * as pg from 'drizzle-orm/pg-core'

export const column = pg.interval()
```

Examples of **correct** code:

```ts title="Correct"
import { integer } from 'drizzle-orm/pg-core'
import { instant } from 'drizzle-pg-dialect/columns/temporal-columns'
```

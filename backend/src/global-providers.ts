import { StandardSchemaSerializerInterceptor } from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core'

import { DevelopmentSessionGuard } from './auth/development-session.guard.ts'
import { ProblemFilter } from './problems/problem.filter.ts'
import { ProblemValidationPipe } from './problems/problem-validation.pipe.ts'

import type { Provider } from '@nestjs/common'

// The guard, pipe, filter and interceptor of every route.
const GLOBAL_PROVIDERS: Provider[] = [
  // Stands in for `SessionGuard` until authentication exists.
  { provide: APP_GUARD, useClass: DevelopmentSessionGuard },
  { provide: APP_PIPE, useClass: ProblemValidationPipe },
  { provide: APP_FILTER, useClass: ProblemFilter },
  // Validates and filters a response against the schema of its route, set by `@SerializeOptions({ schema })`.
  { provide: APP_INTERCEPTOR, useClass: StandardSchemaSerializerInterceptor },
]

export { GLOBAL_PROVIDERS }

import { Logger } from '@nestjs/common'

import type { Logger as QueryLogger } from 'drizzle-orm/logger'

// Parameters stay out of the logs: they can hold personal data.
export class DrizzleLogger implements QueryLogger {

  private readonly logger = new Logger('Drizzle')

  public logQuery(query: string, parameters: unknown[]) {
    this.logger.debug({ msg: 'query', parameterCount: parameters.length, query })
  }

}

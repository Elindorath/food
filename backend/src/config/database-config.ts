import * as z from 'zod'

import { port, readEnvironment } from './environment.ts'

const DEFAULT_POSTGRES_PORT = 5_432

type DatabaseConfig = ReturnType<typeof getDatabaseConfig>

const getDatabaseConfig = () => {
  const environment = readEnvironment({
    POSTGRES_DATABASE: z.string(),
    POSTGRES_HOST: z.string(),
    POSTGRES_PASSWORD: z.string(),
    POSTGRES_PORT: port().default(DEFAULT_POSTGRES_PORT),
    POSTGRES_TLS: z.stringbool().default(false),
    POSTGRES_USERNAME: z.string(),
  })

  return {
    database: environment.POSTGRES_DATABASE,
    host: environment.POSTGRES_HOST,
    password: environment.POSTGRES_PASSWORD,
    poolSize: 10,
    port: environment.POSTGRES_PORT,
    username: environment.POSTGRES_USERNAME,
    useTLS: environment.POSTGRES_TLS,
  }
}

// Owner of the tables, for drizzle-kit and the seed only.
const getMigrationCredentials = () => {
  const environment = readEnvironment({
    POSTGRES_MIGRATOR_PASSWORD: z.string(),
    POSTGRES_MIGRATOR_USERNAME: z.string(),
  })

  return {
    password: environment.POSTGRES_MIGRATOR_PASSWORD,
    username: environment.POSTGRES_MIGRATOR_USERNAME,
  }
}

export {
  getDatabaseConfig,
  getMigrationCredentials,
}
export type {
  DatabaseConfig,
}

import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { drizzle } from 'drizzle-orm/node-postgres'
import { PostgresClient } from 'drizzle-pg-dialect/postgres-client'
import { Pool } from 'pg'

import type { Config } from '../config/config.ts'

import { DrizzleLogger } from './drizzle-logger.ts'
import { schemaTables } from './schema-tables.ts'

import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common'
import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'

@Injectable()
export class DrizzleService implements OnApplicationShutdown, OnModuleInit {

  private readonly logger = new Logger(DrizzleService.name)

  private readonly logIdleClientError = (error: Error) => {
    // `pg` attaches the client, with its socket and cancel key, to the error.
    Reflect.deleteProperty(error, 'client')
    this.logger.error(error)
  }

  private readonly pool: Pool

  // The pool's database, or a transaction of it in a test.
  public database: PgDatabase<NodePgQueryResultHKT, typeof schemaTables>

  public constructor(private readonly configService: ConfigService<Config>) {
    this.pool = new Pool({
      Client: PostgresClient,
      database: this.configService.getOrThrow('database.database', { infer: true }),
      host: this.configService.getOrThrow('database.host', { infer: true }),
      max: this.configService.getOrThrow('database.poolSize', { infer: true }),
      // The column decoders read dates and intervals in these output formats.
      options: '-c DateStyle=ISO -c IntervalStyle=postgres',
      password: this.configService.getOrThrow('database.password', { infer: true }),
      port: this.configService.getOrThrow('database.port', { infer: true }),
      ssl: this.configService.getOrThrow('database.useTLS', { infer: true })
        ? { rejectUnauthorized: false }
        : false,
      user: this.configService.getOrThrow('database.username', { infer: true }),
    })

    /*
     * The pool emits the errors of its idle clients, already discarded.
     * Without a listener, Node stops the process.
     */
    this.pool.on('error', this.logIdleClientError)

    this.database = drizzle(this.pool, {
      casing: 'snake_case',
      logger: new DrizzleLogger(),
      schema: schemaTables,
    })
  }

  // Once the server is closed: the requests in progress still query the pool.
  public async onApplicationShutdown() {
    await this.pool.end()
    this.pool.off('error', this.logIdleClientError)
  }

  public async onModuleInit() {
    // Test connection
    await this.pool.query('SELECT 1')
  }

}

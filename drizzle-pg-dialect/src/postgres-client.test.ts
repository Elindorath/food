import { Buffer } from 'node:buffer'
import { readdirSync } from 'node:fs'
import { URL } from 'node:url'

import BigNumber from 'bignumber.js'
import { Client, types } from 'pg'
import { assert, describe, expect, it, vi } from 'vitest'

import { Decimal } from './columns/decimal-columns.ts'
import { Range } from './columns/range-columns.ts'
import { encodeParameter, parameterEncoders, PostgresClient } from './postgres-client.ts'

import type { QueryResult, Submittable } from 'pg'


/** A submittable, such as a cursor of pg-cursor, with values node-postgres would send. */
class Cursor {

  public readonly submit = vi.fn<Submittable['submit']>()

  public readonly values = [new Decimal('1')]

}

function isRecord(value: unknown): value is { [key: string]: unknown; } {
  return typeof value === 'object' && value !== null
}

describe('postgresClient', () => {
  describe(encodeParameter, () => {
    it.for([
      ['an instant, truncated to the microsecond', Temporal.Instant.from('2026-01-01T10:00:00.123456789Z'), '2026-01-01T10:00:00.123456Z'],
      ['a date', Temporal.PlainDate.from('2026-01-01'), '2026-01-01'],
      [
        'a date-time, truncated to the microsecond',
        Temporal.PlainDateTime.from('2026-01-01T10:00:00.123456789'),
        '2026-01-01T10:00:00.123456',
      ],
      ['a time, truncated to the microsecond', Temporal.PlainTime.from('10:00:00.123456789'), '10:00:00.123456'],
      ['a negative duration', Temporal.Duration.from({ days: -1, hours: -2 }), '-1 days -7200000000 microseconds'],
      ['a range of dates', new Range(Temporal.PlainDate.from('2026-01-01'), null), '[2026-01-01,)'],
      [
        'a range of instants',
        new Range(null, Temporal.Instant.from('2026-01-01T10:00:00.123456789Z')),
        '[,2026-01-01T10:00:00.123456Z)',
      ],
      ['a decimal', new Decimal('-12.50'), '-12.5'],
      ['a plain BigNumber, without exponent', new BigNumber('1e25'), '10000000000000000000000000'],
    ])('should format %s', ([, value, expected]) => {
      expect(encodeParameter(value)).toBe(expected)
    })

    it('should format the elements of nested arrays', () => {
      expect(encodeParameter([[Temporal.PlainDate.from('2026-01-01'), null], [new Decimal('1.0')]])).toStrictEqual([
        ['2026-01-01', null],
        ['1'],
      ])
    })

    it.for([['text'], [1], [null], [new Date(0)], [Buffer.from('a')], [{ end: null, start: null }]])(
      'should leave %o as it is',
      ([value]) => {
        expect(encodeParameter(value)).toBe(value)
      },
    )
  })

  describe('parameterEncoders', () => {
    it('should include the parameter encoders of every column helper', async () => {
      expect.assertions(2)

      const directory = new URL('columns/', import.meta.url)
      const modules = await Promise.all(
        readdirSync(directory)
          .filter((file) => {
            return file.endsWith('.ts') && !file.endsWith('.test.ts')
          })
          .map(async (file) => {
            const url = new URL(file, directory)
            const module: unknown = await import(url.href)

            assert(isRecord(module))

            return module
          }),
      )
      const declared = modules.flatMap((module) => {
        return Object.entries(module)
          .filter(([name]) => {
            return name.endsWith('ParameterEncoders')
          })
          .flatMap(([, encoders]) => {
            return encoders
          })
      })

      expect(declared).not.toHaveLength(0)
      expect(parameterEncoders).toStrictEqual(expect.arrayContaining(declared))
    })
  })

  describe(PostgresClient, () => {
    it('should encode the values passed second', () => {
      const query = vi.spyOn(Client.prototype, 'query').mockReturnValue(undefined)
      const queryCallback = vi.fn<(error: Error, result: QueryResult) => void>()

      const client = new PostgresClient()

      client.query({ text: 'select $1' }, [Temporal.PlainDate.from('2026-01-01')], queryCallback)

      expect(query).toHaveBeenCalledWith(expect.objectContaining({ text: 'select $1' }), ['2026-01-01'], queryCallback)
    })

    it('should encode the values of a plain config', () => {
      const query = vi.spyOn(Client.prototype, 'query').mockReturnValue(undefined)

      const client = new PostgresClient()

      client.query({ text: 'select $1', values: [new Decimal('0.10')] })

      expect(query).toHaveBeenCalledWith(expect.objectContaining({ text: 'select $1', values: ['0.1'] }), undefined)
    })

    describe('type parsers', () => {
      type TypeParsers = { getTypeParser: (oid: number) => (text: string) => unknown; }

      function hasTypeParsers(config: unknown): config is { types: TypeParsers; } {
        return isRecord(config) && isTypeParsers(config.types)
      }

      function isTypeParsers(value: unknown): value is TypeParsers {
        return isRecord(value) && typeof value.getTypeParser === 'function'
      }

      function parsersOf(config: unknown): TypeParsers {
        const query = vi.spyOn(Client.prototype, 'query').mockReturnValue(undefined)

        const client = new PostgresClient()

        client.query(config)

        const sentConfig: unknown = query.mock.calls[0]?.[0]

        assert(hasTypeParsers(sentConfig))

        return sentConfig.types
      }

      it.for([['json', types.builtins.JSON], ['jsonb', types.builtins.JSONB]] as const)('should leave %s as text', ([, oid]) => {
        expect(parsersOf('select 1').getTypeParser(oid)('{"a":0.10000000000000000001}')).toBe('{"a":0.10000000000000000001}')
      })

      it('should delegate other types to the parsers of the config', () => {
        const parser = vi.fn<(text: string) => unknown>()

        expect(parsersOf({ text: 'select 1', types: { getTypeParser: () => {
          return parser
        } } }).getTypeParser(types.builtins.INT4)).toBe(
          parser,
        )
      })

      it('should delegate other types to node-postgres without parsers in the config', () => {
        expect(parsersOf('select 1').getTypeParser(types.builtins.INT4)('42')).toBe(42)
      })
    })

    it('should leave a submittable config as it is', () => {
      const query = vi.spyOn(Client.prototype, 'query').mockReturnValue(undefined)
      const submittable = new Cursor()

      const client = new PostgresClient()

      client.query(submittable)

      expect(query.mock.calls[0]?.[0]).toBe(submittable)
    })
  })
})

import { describe, expect, it } from 'vitest'

import { JsonNumber, parseJson, standardJson } from './parse-json.ts'

describe(parseJson, () => {
  describe(parseJson, () => {
    it('should parse JSON', () => {
      expect(parseJson('{"a":[1,"b",null,true,{"c":1.5}]}')).toStrictEqual({ a: [1, 'b', null, true, { c: 1.5 }] })
    })

    it.for(['0.1', '12.10', '-3', '9007199254740991', '1e-7'])('should parse %s as a number', (number) => {
      expect(parseJson(number)).toBe(Number(number))
    })

    it.for(['12345678901234567890.123', '9007199254740993', '0.10000000000000000001', '1e400'])(
      'should parse %s as a JsonNumber of its digits',
      (number) => {
        expect(parseJson(`[${number}]`)).toStrictEqual([new JsonNumber(number)])
      },
    )
  })

  describe(standardJson, () => {
    it('should replace each JsonNumber with the closest number', () => {
      expect(standardJson(parseJson('{"a":[9007199254740993,"9007199254740993",{"b":1e400}],"c":null}'))).toStrictEqual({
        a: [9_007_199_254_740_992, '9007199254740993', { b: Number.POSITIVE_INFINITY }],
        c: null,
      })
    })
  })
})

import type {
  ElementOf,
  NumberData,
  NumericColumnType,
  TextValue,
} from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { Column, SQLWrapper } from 'drizzle-orm'

/** What follows the first pattern of `Patterns` that `S` starts with, `false` when none. */
type AfterPattern<
  S extends string,
  Patterns extends readonly string[]
> = Patterns extends readonly [
  infer Pattern extends string,
  ...infer Others extends readonly string[]
]
  ? S extends `${Pattern}${infer Rest}`
    ? Rest
    : AfterPattern<S, Others>
  : false

/**
 * `true` when `Format` only holds `Patterns`, text between double quotes, and characters other than letters,
 * an error message otherwise.
 */
type CheckFormat<
  Format extends string,
  Patterns extends readonly string[]
> = Format extends ''
  ? true
  : Format extends `"${string}"${infer Rest}`
    ? CheckFormat<Rest, Patterns>
    : Format extends `"${string}`
      ? `unclosed double quote at "${Format}"`
      : AfterPattern<Format, Patterns> extends infer Rest extends string
        ? CheckFormat<Rest, Patterns>
        : Format extends `${infer Character}${infer Rest}`
          ? IsLetter<Character> extends true
            ? `unknown pattern at "${Format}": quote text with double quotes`
            : CheckFormat<Rest, Patterns>
          : true

type CheckFormatOf<Format extends string, E> = FormatFamily<E> extends 'numeric'
  ? CheckFormat<Format, NumericPatterns>
  : FormatFamily<E> extends 'dateTime'
    ? CheckFormat<Format, DateTimePatterns>
    : CheckFormat<Format, DateTimePatterns> extends true
      ? true
      : CheckFormat<Format, NumericPatterns>

type DateTime1 = ['D', 'I', 'J', 'Q', 'W', 'Y']

type DateTime2 = [
  'AD',
  'AM',
  'BC',
  'CC',
  'DD',
  'DY',
  'Dy',
  'FM',
  'HH',
  'ID',
  'IW',
  'IY',
  'MI',
  'MM',
  'MS',
  'OF',
  'PM',
  'RM',
  'SS',
  'TH',
  'TM',
  'TZ',
  'US',
  'WW',
  'YY'
]

type DateTime3 = [
  'DAY',
  'Day',
  'DDD',
  'FF1',
  'FF2',
  'FF3',
  'FF4',
  'FF5',
  'FF6',
  'IYY',
  'MON',
  'Mon',
  'TZH',
  'TZM',
  'YYY'
]

type DateTime4 = [
  'A.D.',
  'A.M.',
  'B.C.',
  'P.M.',
  'HH24',
  'HH12',
  'IDDD',
  'IYYY',
  'SSSS',
  'YYYY'
]

// Patterns are tried in this order: longer ones first, so `MONTH` isn't read as `MON` followed by `TH`.
type DateTime5 = ['MONTH', 'Month', 'SSSSS', 'Y,YYY']

/** Date and time patterns of `to_char`, with the `FM` and `TM` prefixes and the `TH` suffix. */
type DateTimePatterns = [
  ...DateTime5,
  ...Lower<DateTime5>,
  ...DateTime4,
  ...Lower<DateTime4>,
  ...DateTime3,
  ...Lower<DateTime3>,
  ...DateTime2,
  ...Lower<DateTime2>,
  ...DateTime1,
  ...Lower<DateTime1>
]

/** Patterns `to_char` reads for a value of `E`: numeric, date and time, or both when its type is unknown. */
type FormatFamily<E> = E extends Column
  ? E['_']['columnType'] extends NumericColumnType
    ? 'numeric'
    : E['_']['columnType'] extends 'PgCustomColumn'
      ? NonNullable<ElementOf<E>> extends bigint | number | BigNumber
        ? 'numeric'
        : 'dateTime'
      : 'dateTime'
  : unknown extends ElementOf<E>
    ? 'any'
    : NonNullable<ElementOf<E>> extends NumberData
      ? 'numeric'
      : 'dateTime'

type IsLetter<C extends string> = Lowercase<C> extends Uppercase<C> ? false : true

/**
 * `F`, or an error message as the type to assign to, when `F` is a string that isn't a literal, which can't be
 * checked, or when `Result`, the check of `F`, isn't `true`.
 */
type LiteralFormat<
  FunctionName extends string,
  F extends string,
  Result
> = string extends F
  ? `${FunctionName} format: a string literal, or an SQL expression`
  : Result extends true
    ? F
    : `${FunctionName} format: ${Result & string}`

type Lower<T extends readonly string[]> = { [K in keyof T]: Lowercase<T[K]> }

type Numeric1 = ['D', 'G', 'L', 'S', 'V']

type Numeric2 = ['FM', 'MI', 'PL', 'PR', 'RN', 'SG', 'TH']

type Numeric4 = ['EEEE']

/** Numeric patterns of `to_char` written with letters, with the `FM` prefix and the `TH` suffix. */
type NumericPatterns = [
  ...Numeric4,
  ...Lower<Numeric4>,
  ...Numeric2,
  ...Lower<Numeric2>,
  ...Numeric1,
  ...Lower<Numeric1>
]

/**
 * {@link ToCharFormat} for the patterns that `FunctionName` reads: numeric ones for `to_number`, date and time ones
 * otherwise.
 */
type ParsingFormat<
  FunctionName extends 'to_date' | 'to_number' | 'to_timestamp',
  F
> = F extends string
  ? LiteralFormat<
    FunctionName,
    F,
    CheckFormat<
      F,
      FunctionName extends 'to_number' ? NumericPatterns : ParsingPatterns
    >
  >
  : F extends SQLWrapper
    ? TextValue<F>
    : never

/** Date and time patterns of `to_timestamp` and `to_date`, with the `FX` prefix. */
type ParsingPatterns = ['FX', 'fx', ...DateTimePatterns]

/**
 * `F`, or an error message as the type to assign to, when `F` is:
 * - a string that isn't a literal, which can't be checked,
 * - a literal holding letters that aren't patterns for a value of `E`, outside double quotes,
 * - an expression that isn't text.
 */
type ToCharFormat<E, F> = F extends string
  ? LiteralFormat<'to_char', F, CheckFormatOf<F, E>>
  : F extends SQLWrapper
    ? TextValue<F>
    : never

export type { ParsingFormat, ToCharFormat }

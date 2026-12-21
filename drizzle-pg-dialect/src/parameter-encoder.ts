/** Formats a value of its type as Postgres reads it, `undefined` for values of other types. */
export type ParameterEncoder = (value: unknown) => string | undefined

/*
 * Node-postgres sends a parameter object as JSON, a quoted string Postgres rejects. These encoders format the values
 * no column encodes: compared with an SQL expression, or written in an `sql` template.
 */
export function parameterEncoder<T>(
  type: abstract new (...constructorArguments: never[]) => T,
  encode: (value: T) => string,
): ParameterEncoder {
  return (value) => {
    return value instanceof type ? encode(value) : undefined
  }
}

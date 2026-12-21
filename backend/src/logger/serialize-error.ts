import { DrizzleQueryError } from 'drizzle-orm'

import type { SerializedError } from 'pino'

// Query parameters stay out of the logs: they can hold personal data.
export const serializeError = (serialized: SerializedError): SerializedError => {
  // DrizzleQueryError appends this line to its message, hence to the stack and to the messages of the errors it causes.
  const parameterLines = causeChain(serialized.raw)
    .filter((error) => {
      return error instanceof DrizzleQueryError
    })
    .map((error) => {
      return `\nparams: ${String(error.params)}`
    })

  let { message, stack } = serialized

  for (const line of parameterLines) {
    message = message.replaceAll(line, '')
    stack = stack.replaceAll(line, '')
  }

  const result: SerializedError = { ...serialized, message, stack }

  if (serialized.raw instanceof DrizzleQueryError) {
    delete result.params
  }

  return result
}

function* causeChain(error: unknown) {
  for (let current = error; Error.isError(current); { cause: current } = current) {
    yield current
  }
}

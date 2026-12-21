import process from 'node:process'

import * as z from 'zod'

const MAX_PORT = 65_535

const port = () => {
  return z.coerce.number().int()
    .min(1)
    .max(MAX_PORT)
}

// Reads the variables of `shape` from `process.env`. An empty variable counts as unset: `PORT=` is not port 0.
const readEnvironment = <Shape extends z.ZodRawShape>(shape: Shape) => {
  // eslint-disable-next-line n/no-process-env -- The configuration reads the environment here only.
  const variables = Object.fromEntries(Object.entries(process.env).filter(([, value]) => {
    return value !== ''
  }))
  const result = z.object(shape).safeParse(variables)

  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`)
  }

  return result.data
}

export { port, readEnvironment }

import { ResponseError } from './gen/.kubb/client'

/** Whether the API answered with the status `expected`. */
export const isStatus = (error: Error, expected: number) => {
  return ResponseError.is(error) && error.status === expected
}

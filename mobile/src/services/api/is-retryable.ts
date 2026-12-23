import { ResponseError } from './gen/.kubb/client'

const HTTP_INTERNAL_SERVER_ERROR = 500
const HTTP_REQUEST_TIMEOUT = 408
const HTTP_TOO_MANY_REQUESTS = 429

const PASSING_REFUSALS = new Set([HTTP_REQUEST_TIMEOUT, HTTP_TOO_MANY_REQUESTS])

/** Whether sending the request again may pass: the API refused any other 4xx for good. */
export const isRetryable = (error: Error) => {
  return !ResponseError.is(error) || error.status >= HTTP_INTERNAL_SERVER_ERROR || PASSING_REFUSALS.has(error.status)
}

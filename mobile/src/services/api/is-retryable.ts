import { ResponseError } from './gen/.kubb/client'

const HTTP_INTERNAL_SERVER_ERROR = 500

/** Whether sending the request again may pass: the API refused a 4xx for good. */
export const isRetryable = (error: Error) => {
  return !ResponseError.is(error) || error.status >= HTTP_INTERNAL_SERVER_ERROR
}

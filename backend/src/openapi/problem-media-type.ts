import { PROBLEM_MEDIA_TYPE } from '../problems/problem.ts'

import type { OpenAPIObject } from '@nestjs/swagger'

const FIRST_ERROR_STATUS = 400
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const

// `@nestjs/swagger` gives every response of a route the same media type; error responses are problem details.
export const useProblemMediaType = (document: OpenAPIObject) => {
  const errorResponses = Object.values(document.paths)
    .flatMap((pathItem) => {
      return HTTP_METHODS.map((method) => {
        return pathItem[method]
      })
    })
    .flatMap((operation) => {
      return Object.entries(operation?.responses ?? {})
    })
    .flatMap(([status, response]) => {
      return (response === undefined || !('content' in response) || Number(status) < FIRST_ERROR_STATUS) ? [] : [response]
    })

  for (const response of errorResponses) {
    const json = response.content?.['application/json']

    if (json !== undefined) {
      response.content = { [PROBLEM_MEDIA_TYPE]: json }
    }
  }

  return document
}

import { createParamDecorator, HttpException, HttpStatus } from '@nestjs/common'

import type { ExecutionContext } from '@nestjs/common'
import type { FastifyRequest } from 'fastify'

const strongEtagPattern = /^"(?<version>\d+)"$/u

// Versions named by the strong entity tags of `If-Match`. A weak or malformed tag names none, so it never matches.
const parseVersions = (header: string) => {
  return header.split(',')
    .map((tag) => {
      return strongEtagPattern.exec(tag.trim())?.groups?.version
    })
    .filter((version) => {
      return version !== undefined
    })
    .map(Number)
}

// `*` names no version: the API requires the version the client last read. Resolved before the pipes, so before the body is validated.
const ifMatch = createParamDecorator((_data: unknown, context: ExecutionContext): number[] => {
  const header = context.switchToHttp().getRequest<FastifyRequest>().headers['if-match']

  if (header === undefined || header.trim() === '*') {
    throw new HttpException('Precondition Required', HttpStatus.PRECONDITION_REQUIRED)
  }

  return parseVersions(header)
})

export { ifMatch }

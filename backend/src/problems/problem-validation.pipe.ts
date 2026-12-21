import { Injectable, StandardSchemaValidationPipe } from '@nestjs/common'

import { MAX_VALIDATION_ERRORS, ProblemException } from './problem.ts'

import type { ArgumentMetadata, PipeTransform, StandardSchemaValidationPipeOptions } from '@nestjs/common'

import type { ValidationError } from './problem.ts'

type Issue = Parameters<NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>>[0][number]

// RFC 6901 escapes `~` and `/` inside a reference token.
const toPointer = (path: string[]) => {
  const tokens = path.map((segment) => {
    return `/${segment.replaceAll('~', '~0').replaceAll('/', '~1')}`
  })

  return tokens.join('')
}

// Body issues are located by a JSON Pointer, query and route parameter issues by their name.
const toValidationError = (issue: Issue, metadata: ArgumentMetadata): ValidationError => {
  const segments = (issue.path ?? []).map((segment) => {
    return String(typeof segment === 'object' ? segment.key : segment)
  })
  const path = metadata.data === undefined ? segments : [metadata.data, ...segments]

  return metadata.type === 'body'
    ? { detail: issue.message, pointer: toPointer(path) }
    : { detail: issue.message, parameter: path[0] ?? '' }
}

@Injectable()
export class ProblemValidationPipe extends StandardSchemaValidationPipe implements PipeTransform {

  public override async transform<T>(value: T, metadata: ArgumentMetadata): Promise<T> {
    if (metadata.schema === undefined || !this.toValidate(metadata)) {
      return value
    }

    this.stripProtoKeys(value)

    const result = await this.validate<T>(value, metadata.schema)

    if (result.issues !== undefined) {
      const errors = result.issues.slice(0, MAX_VALIDATION_ERRORS).map((issue) => {
        return toValidationError(issue, metadata)
      })

      throw new ProblemException('validation-failed', { errors })
    }

    return result.value
  }

}

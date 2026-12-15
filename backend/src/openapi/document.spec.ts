import { Body, Controller, Post } from '@nestjs/common'
import { ApiResponse } from '@nestjs/swagger'
import { describe, expect, it as baseIt } from 'vitest'
import * as z from 'zod'

import { createProblemSchema, validationProblemSchema } from '../problems/problem.ts'
import { createApiApp } from '../testing/create-api-app.ts'

import { createOpenApiDocument } from './document.ts'

const createItemSchema = z.strictObject({ label: z.string() }).meta({ id: 'CreateItem' })
const itemSchema = z.object({ id: z.string(), label: z.string(), note: z.string().nullable() }).meta({ id: 'Item' })

@Controller('items')
class ItemsController {

  @Post()
  @ApiResponse({ standardSchema: itemSchema, status: 201 })
  @ApiResponse({ standardSchema: createProblemSchema('CreateItemProblem', ['id-conflict']), status: 409 })
  @ApiResponse({ standardSchema: validationProblemSchema, status: 422 })
  public create(@Body({ schema: createItemSchema }) body: z.output<typeof createItemSchema>) {
    return { ...body, id: 'a', note: null }
  }

}

const it = baseIt
  .extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
    const app = await createApiApp(ItemsController, [])

    onCleanup(async () => {
      await app.close()
    })

    return app
  })
  .extend('document', { scope: 'file' }, ({ app }) => {
    return createOpenApiDocument(app)
  })

describe(createOpenApiDocument, () => {
  it('should declare OpenAPI 3.1', ({ document }) => {
    expect(document.openapi).toBe('3.1.0')
  })

  it('should serve errors as problem details and successes as JSON', ({ document }) => {
    const mediaTypes = (status: string) => {
      const response = document.paths['/items']?.post?.responses[status]

      return (response !== undefined && 'content' in response)
        ? Object.keys(response.content ?? {})
        : []
    }

    expect(mediaTypes('201')).toStrictEqual(['application/json'])
    expect(mediaTypes('409')).toStrictEqual(['application/problem+json'])
    expect(mediaTypes('422')).toStrictEqual(['application/problem+json'])
  })

  it('should let responses gain fields but refuse unknown request fields', ({ document }) => {
    const schemas = document.components?.schemas ?? {}

    expect(schemas.Item).not.toHaveProperty('additionalProperties')
    expect(schemas.CreateItem).toHaveProperty('additionalProperties', false)
  })

  it('should write a nullable field as required with a null type', ({ document }) => {
    expect(document.components?.schemas?.Item).toMatchObject({
      properties: { note: { type: ['string', 'null'] } },
      required: ['id', 'label', 'note'],
    })
  })
})

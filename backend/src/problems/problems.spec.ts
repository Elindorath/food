import { Body, Controller, Get, Param, Post, Query, SerializeOptions } from '@nestjs/common'
import { describe, expect, it as baseIt } from 'vitest'
import * as z from 'zod'

import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { createApiApp } from '../testing/create-api-app.ts'

import { ProblemException } from './problem.ts'

const itemSchema = z.object({ id: z.string(), label: z.string() })

@Controller('items')
class ItemsController {

  @Get('conflict')
  public conflict() {
    throw new ProblemException('id-conflict')
  }

  @Post()
  public create(@Body({ schema: z.strictObject({ label: z.string().min(1), tags: z.array(z.string()) }) }) body: unknown) {
    return body
  }

  @Get('failure')
  public failure() {
    throw new Error('secret internal message')
  }

  @Get('invalid')
  @SerializeOptions({ schema: itemSchema })
  public invalid() {
    return { id: 'a' }
  }

  @Get()
  public list(@Query({ schema: paginationSchema }) query: z.output<typeof paginationSchema>) {
    return query
  }

  @Get(':id')
  @SerializeOptions({ schema: itemSchema })
  public read(@Param('id', { schema: z.uuid() }) id: string) {
    return { id, internal: 'not in the contract', label: 'Tomato' }
  }

}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(ItemsController, [])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('problem details', () => {
  it('should answer an unknown route with a generic problem that does not repeat the URL', async ({ app }) => {
    expect.assertions(3)

    const response = await app.inject({ method: 'GET', url: '/unknown' })

    expect(response.statusCode).toBe(404)
    expect(response.headers['content-type']).toBe('application/problem+json; charset=utf-8')
    expect(response.json()).toStrictEqual({ status: 404, title: 'Not Found', type: 'about:blank' })
  })

  it('should refuse a limit of 0 with the parameter name', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/items?limit=0' })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({
      code: 'validation-failed',
      errors: [{ parameter: 'limit' }],
      status: 422,
      title: 'Request validation failed',
      type: '/problems/validation-failed',
    })
  })

  it('should apply the pagination defaults', async ({ app }) => {
    expect.assertions(1)

    const response = await app.inject({ method: 'GET', url: '/items?limit=500' })

    expect(response.json()).toStrictEqual({ limit: 100 })
  })

  it('should locate body errors with a JSON Pointer', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'POST', payload: { label: '', tags: ['a', 1] }, url: '/items' })

    expect(response.statusCode).toBe(422)
    expect(response.json<{ errors: Array<{ pointer?: string; }>; }>().errors.map((error) => {
      return error.pointer
    })).toStrictEqual(['/label', '/tags/1'])
  })

  it('should refuse an unknown body field', async ({ app }) => {
    expect.assertions(1)

    const response = await app.inject({ method: 'POST', payload: { label: 'a', tags: [], unknown: 1 }, url: '/items' })

    expect(response.statusCode).toBe(422)
  })

  it('should refuse a malformed route parameter', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/items/abc' })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ errors: [{ parameter: 'id' }] })
  })

  it('should answer an API problem with its code', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/items/conflict' })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toStrictEqual({ code: 'id-conflict', status: 409, title: 'Identifier already in use', type: '/problems/id-conflict' })
  })

  it('should hide the message of an unexpected error', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/items/failure' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toStrictEqual({ status: 500, title: 'Internal Server Error', type: 'about:blank' })
  })

  it('should remove from a response the fields its schema does not declare', async ({ app }) => {
    expect.assertions(2)

    const id = '019b0f7e-8a4c-7c3e-9f2a-3d5b6c7d8e9f'
    const response = await app.inject({ method: 'GET', url: `/items/${id}` })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toStrictEqual({ id, label: 'Tomato' })
  })

  it('should refuse to send a response that does not match its schema', async ({ app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url: '/items/invalid' })

    expect(response.statusCode).toBe(500)
    expect(response.json()).toStrictEqual({ status: 500, title: 'Internal Server Error', type: 'about:blank' })
  })
})

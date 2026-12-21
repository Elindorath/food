import { Body, Controller, Patch } from '@nestjs/common'
import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../../testing/create-api-app.ts'

@Controller('documents')
class DocumentsController {

  @Patch()
  public update(@Body() patch: unknown) {
    return { patch }
  }

}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(DocumentsController, [])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

const sendPatch = async (app: Awaited<ReturnType<typeof createApiApp>>, payload: string) => {
  return app.inject({ headers: { 'content-type': 'application/merge-patch+json' }, method: 'PATCH', payload, url: '/documents' })
}

describe('useMergePatchParser', () => {
  it('should read a Merge Patch as JSON, keeping its null members', async ({ app }) => {
    expect.assertions(2)

    const response = await sendPatch(app, '{"description":null,"title":"Tart"}')

    expect(response.statusCode).toBe(200)

    expect(response.json()).toStrictEqual({ patch: { description: null, title: 'Tart' } })
  })

  it.for([
    { case: 'invalid JSON', payload: '{"title":' },
    { case: 'a __proto__ member', payload: '{"__proto__":{"admin":true}}' },
    { case: 'a constructor member', payload: '{"constructor":{"prototype":{"admin":true}}}' },
  ])('should refuse $case', async ({ payload }, { app }) => {
    expect.assertions(2)

    const response = await sendPatch(app, payload)

    expect(response.statusCode).toBe(400)
    expect(response.json()).toStrictEqual({ status: 400, title: 'Bad Request', type: 'about:blank' })
  })
})

import { Controller, Get } from '@nestjs/common'
import { describe, expect, it as baseIt } from 'vitest'

import { createApiApp } from '../../testing/create-api-app.ts'

@Controller('responses')
class ResponsesController {

  @Get('failure')
  public failure(): never {
    throw new Error('failure')
  }

  @Get('success')
  public success() {
    return { success: true }
  }

}

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(ResponsesController, [])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe('useNoStore', () => {
  it.for([
    { case: 'a success', status: 200, url: '/responses/success' },
    { case: 'an error', status: 500, url: '/responses/failure' },
    { case: 'an unknown route', status: 404, url: '/unknown' },
  ])('should forbid storing $case', async ({ status, url }, { app }) => {
    expect.assertions(2)

    const response = await app.inject({ method: 'GET', url })

    expect(response.statusCode).toBe(status)
    expect(response.headers['cache-control']).toBe('no-store')
  })
})

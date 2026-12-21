import { HttpException, HttpStatus, NotFoundException } from '@nestjs/common'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { ProblemException } from '../problems/problem.ts'
import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { RecipesController } from './recipes.controller.ts'
import { RecipesService } from './recipes.service.ts'

const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const FUTURE_ID = '0b9b0f7e-0000-7000-8000-0000000000b1'

const recipe = {
  authorId: DEVELOPMENT_USER_ID,
  id: RECIPE_ID,
  categoryIds: [],
  cookDuration: 'PT0S',
  description: null,
  difficulty: 2,
  ingredients: [{ ingredientId: INGREDIENT_ID, quantity: 200, unitCode: 'g' }],
  photoUrl: null,
  prepDuration: 'PT20M',
  servings: 4,
  steps: [],
  title: 'Tart',
}
const body = {
  id: RECIPE_ID,
  categoryIds: [],
  difficulty: 2,
  ingredients: [{ ingredientId: INGREDIENT_ID, quantity: '200', unitCode: 'g' }],
  prepDuration: 'PT20M',
  servings: 4,
  steps: [],
  title: '  Tart ',
}

const recipesService = {
  create: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  delete: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  find: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
  update: vi.fn<(...parameters: Parameters<RecipesService['update']>) => Promise<unknown>>(),
}

const mergePatch = 'application/merge-patch+json'

const it = baseIt.extend('app', { scope: 'file' }, async ({}, { onCleanup }) => {
  const app = await createApiApp(RecipesController, [{ provide: RecipesService, useValue: recipesService }])

  onCleanup(async () => {
    await app.close()
  })

  return app
})

describe(RecipesController, () => {
  describe('get (GET /recipes/:id)', () => {
    it('should answer the recipe with only the fields of Recipe, and its version as ETag', async ({ app }) => {
      expect.assertions(4)

      recipesService.find.mockResolvedValueOnce({ recipe: { ...recipe, createdByUserId: DEVELOPMENT_USER_ID }, version: 3 })

      const response = await app.inject({ method: 'GET', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(200)
      expect(response.headers.etag).toBe('"3"')
      expect(response.json()).toStrictEqual(recipe)
      expect(recipesService.find.mock.calls).toStrictEqual([[RECIPE_ID]])
    })

    it('should answer a generic 404 when the service finds nothing', async ({ app }) => {
      expect.assertions(2)

      recipesService.find.mockRejectedValueOnce(new NotFoundException())

      const response = await app.inject({ method: 'GET', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(404)
      expect(response.json()).toStrictEqual({ status: 404, title: 'Not Found', type: 'about:blank' })
    })

    it('should refuse an id that is not a UUID', async ({ app }) => {
      expect.assertions(3)

      const response = await app.inject({ method: 'GET', url: '/recipes/abc' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ parameter: 'id' }] })
      expect(recipesService.find).not.toHaveBeenCalled()
    })
  })

  describe('create (POST /recipes)', () => {
    it('should answer 201 with the recipe and its version as ETag', async ({ app }) => {
      expect.assertions(3)

      recipesService.create.mockResolvedValueOnce({ created: true, recipe, version: 1 })

      const response = await app.inject({ body, method: 'POST', url: '/recipes' })

      expect(response.statusCode).toBe(201)
      expect(response.headers.etag).toBe('"1"')
      expect(response.json()).toStrictEqual(recipe)
    })

    it('should pass the principal and the parsed body to the service', async ({ app }) => {
      expect.assertions(2)

      recipesService.create.mockResolvedValueOnce({ created: true, recipe, version: 1 })

      await app.inject({ body: { ...body, description: '' }, method: 'POST', url: '/recipes' })

      const [principal, input] = recipesService.create.mock.calls[0] ?? []

      expect(principal).toStrictEqual({ sessionId: 'development', userId: DEVELOPMENT_USER_ID })
      expect(input).toMatchObject({ description: undefined, title: 'Tart' })
    })

    it('should answer 200 to a replay', async ({ app }) => {
      expect.assertions(2)

      recipesService.create.mockResolvedValueOnce({ created: false, recipe, version: 4 })

      const response = await app.inject({ body, method: 'POST', url: '/recipes' })

      expect(response.statusCode).toBe(200)
      expect(response.headers.etag).toBe('"4"')
    })

    it('should answer the conflict the service raises', async ({ app }) => {
      expect.assertions(2)

      recipesService.create.mockRejectedValueOnce(new ProblemException('id-conflict'))

      const response = await app.inject({ body, method: 'POST', url: '/recipes' })

      expect(response.statusCode).toBe(409)
      expect(response.json()).toMatchObject({ code: 'id-conflict' })
    })

    it.for([
      { body: { ...body, photoUrl: 'https://example.com/tart.jpg' }, case: 'an unknown field', pointer: '' },
      { body: { ...body, id: FUTURE_ID }, case: 'an id from more than a day ahead', pointer: '/id' },
      { body: { ...body, id: '019b0f7e-0000-4000-8000-0000000000b1' }, case: 'an id that is not a UUIDv7', pointer: '/id' },
      { body: { ...body, title: '  ' }, case: 'a blank title', pointer: '/title' },
      { body: { ...body, ingredients: [{ ...body.ingredients[0], quantity: '0.004' }] }, case: 'a quantity rounded to 0', pointer: '/ingredients/0/quantity' },
      { body: { ...body, ingredients: [body.ingredients[0], body.ingredients[0]] }, case: 'an ingredient listed twice', pointer: '/ingredients/1/ingredientId' },
      { body: { ...body, categoryIds: [INGREDIENT_ID, INGREDIENT_ID] }, case: 'a category listed twice', pointer: '/categoryIds/1' },
      { body: { ...body, steps: [{ instruction: ' ' }] }, case: 'a blank step', pointer: '/steps/0/instruction' },
    ])('should refuse $case', async ({ body: invalidBody, pointer }, { app }) => {
      expect.assertions(3)

      const response = await app.inject({ body: invalidBody, method: 'POST', url: '/recipes' })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ pointer }] })
      expect(recipesService.create).not.toHaveBeenCalled()
    })
  })

  describe('update (PATCH /recipes/:id)', () => {
    it('should answer the recipe as changed, with its new version as ETag', async ({ app }) => {
      expect.assertions(3)

      recipesService.update.mockResolvedValueOnce({ recipe, version: 4 })

      const response = await app.inject({
        body: { title: 'Tart' },
        headers: { 'content-type': mergePatch, 'if-match': '"3"' },
        method: 'PATCH',
        url: `/recipes/${RECIPE_ID}`,
      })

      expect(response.statusCode).toBe(200)
      expect(response.headers.etag).toBe('"4"')
      expect(response.json()).toStrictEqual(recipe)
    })

    it('should pass the principal, the parsed patch and the strong versions of If-Match to the service', async ({ app }) => {
      expect.assertions(4)

      recipesService.update.mockResolvedValueOnce({ recipe, version: 4 })

      await app.inject({

        body: { cookDuration: 'PT90M', description: '', prepDuration: null, title: ' Tart ' },
        headers: { 'content-type': mergePatch, 'if-match': '"2", W/"3", "4"' },
        method: 'PATCH',
        url: `/recipes/${RECIPE_ID}`,
      })

      const [principal, change] = recipesService.update.mock.calls[0] ?? []
      const { id, patch, versions } = change ?? {}

      expect(principal).toStrictEqual({ sessionId: 'development', userId: DEVELOPMENT_USER_ID })
      expect({ id, versions }).toStrictEqual({ id: RECIPE_ID, versions: [2, 4] })

      expect(patch).toMatchObject({ description: null, prepDuration: null, title: 'Tart' })
      expect(patch?.cookDuration?.toString()).toBe('PT1H30M')
    })

    it.for([
      { case: 'without If-Match', headers: {} },
      { case: 'with If-Match: *', headers: { 'if-match': '*' } },
    ])('should answer a generic 428 $case, before validating the body', async ({ headers }, { app }) => {
      expect.assertions(3)

      const response = await app.inject({ body: { difficulty: 9 }, headers: { 'content-type': mergePatch, ...headers }, method: 'PATCH', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(428)
      expect(response.json()).toStrictEqual({ status: 428, title: 'Precondition Required', type: 'about:blank' })
      expect(recipesService.update).not.toHaveBeenCalled()
    })

    it.for([

      { body: { difficulty: null }, case: 'clearing a required member', pointer: '/difficulty' },
      { body: { photoUrl: 'https://example.com/tart.jpg' }, case: 'an unknown member', pointer: '' },
      { body: { id: RECIPE_ID }, case: 'the id', pointer: '' },
      { body: { title: ' ' }, case: 'a blank title', pointer: '/title' },
    ])('should refuse $case', async ({ body: invalidPatch, pointer }, { app }) => {
      expect.assertions(3)

      const response = await app.inject({ body: invalidPatch, headers: { 'content-type': mergePatch, 'if-match': '"3"' }, method: 'PATCH', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'validation-failed', errors: [{ pointer }] })
      expect(recipesService.update).not.toHaveBeenCalled()
    })

    it.for([
      { error: new HttpException('Precondition Failed', HttpStatus.PRECONDITION_FAILED), problem: { status: 412, title: 'Precondition Failed', type: 'about:blank' } },
      { error: new ProblemException('recipe-author-required'), problem: { code: 'recipe-author-required', status: 403, title: 'Only the recipe author can do this', type: '/problems/recipe-author-required' } },
    ])('should answer the $problem.status the service raises', async ({ error, problem }, { app }) => {
      expect.assertions(2)

      recipesService.update.mockRejectedValueOnce(error)

      const response = await app.inject({ body: {}, headers: { 'content-type': mergePatch, 'if-match': '"3"' }, method: 'PATCH', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(problem.status)
      expect(response.json()).toStrictEqual(problem)
    })
  })

  describe('delete (DELETE /recipes/:id)', () => {
    it('should answer 204 once the service deleted the recipe of the principal', async ({ app }) => {
      expect.assertions(3)

      recipesService.delete.mockResolvedValueOnce(undefined)

      const response = await app.inject({ method: 'DELETE', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(204)
      expect(response.body).toBe('')
      expect(recipesService.delete.mock.calls).toStrictEqual([[{ sessionId: 'development', userId: DEVELOPMENT_USER_ID }, RECIPE_ID]])
    })

    it.for<{ error: HttpException; status: number; }>([
      { error: new ProblemException('recipe-author-required'), status: 403 },
      { error: new NotFoundException(), status: 404 },
    ])('should answer the $status the service raises', async ({ error, status }, { app }) => {
      expect.assertions(1)

      recipesService.delete.mockRejectedValueOnce(error)

      const response = await app.inject({ method: 'DELETE', url: `/recipes/${RECIPE_ID}` })

      expect(response.statusCode).toBe(status)
    })
  })
})

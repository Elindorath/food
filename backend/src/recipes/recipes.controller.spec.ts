import { NotFoundException } from '@nestjs/common'
import { describe, expect, it as baseIt, vi } from 'vitest'

import { ProblemException } from '../problems/problem.ts'
import { createApiApp, DEVELOPMENT_USER_ID } from '../testing/create-api-app.ts'

import { RecipesController } from './recipes.controller.ts'
import { RecipesService } from './recipes.service.ts'

const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000000b1'
const INGREDIENT_ID = '019b0f7e-0000-7000-8000-0000000000c1'
const FUTURE_ID = '0b9b0f7e-0000-7000-8000-0000000000b1'

const recipe = {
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
  find: vi.fn<(...parameters: unknown[]) => Promise<unknown>>(),
}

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
})

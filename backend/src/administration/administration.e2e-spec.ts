import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { insertValues } from 'drizzle-pg-dialect/row-values/row-values'
import { assert, describe, expect } from 'vitest'

import type { DrizzleService } from '../database/drizzle.service.ts'
import { aisleKindTable } from '../database/schema/aisle-kind-table.ts'
import { allergenTable } from '../database/schema/allergen-table.ts'
import { dishTypeTable } from '../database/schema/dish-type-table.ts'
import { ingredientTable } from '../database/schema/ingredient-table.ts'
import { ingredientUnitTable } from '../database/schema/ingredient-unit-table.ts'
import { recipeIngredientTable } from '../database/schema/recipe-ingredient-table.ts'
import { recipeTable } from '../database/schema/recipe-table.ts'
import { unitTable } from '../database/schema/unit-table.ts'
import { createOpenApiDocument } from '../openapi/document.ts'
import { createAuthClient, METHODS } from '../testing/auth-client.ts'
import type { Method, SendOptions } from '../testing/auth-client.ts'
import { ADMIN_EMAIL } from '../testing/create-auth-app.ts'
import { it } from '../testing/database-test.ts'
import { createPasskeyDevice } from '../testing/passkey-device.ts'

const ALICE = 'alice@food.example'
const LEEK_ID = '019b0f7e-0000-7000-8000-0000000a0001'
const ONION_ID = '019b0f7e-0000-7000-8000-0000000a0002'
const RECIPE_ID = '019b0f7e-0000-7000-8000-0000000a0003'
const LEEK_URL = `/admin/ingredients/${LEEK_ID}`
const RECIPE_URL = `/admin/recipes/${RECIPE_ID}`

const leek = {
  id: LEEK_ID,
  name: 'Leek',
  sourceFoodId: 'one:1',
  allergens: { GLUTEN: 'ABSENT', LACTOSE: 'ABSENT' },
  carbs: null,
  curatedAt: null,
  defaultAisleCode: 'produce',
  defaultUnitCode: 'g',
  diet: null,
  fat: null,
  fiber: null,
  kcal: 30,
  kind: 'INGREDIENT',
  protein: null,
  unitCodes: ['g', 'kg'],
}

// Two ingredients, and a recipe of `authorId` with the leek.
const insertCatalogue = async ({ database }: DrizzleService, authorId: string) => {
  await database.insert(unitTable).values(insertValues(unitTable, [
    { abbreviation: 'g', code: 'g', dimension: 'MASS' as const, label: 'gram', toBase: new Decimal('1') },
    { abbreviation: 'kg', code: 'kg', dimension: 'MASS' as const, label: 'kilogram', toBase: new Decimal('1000') },
  ]))
  await database.insert(aisleKindTable).values(insertValues(aisleKindTable, [{ code: 'produce', label: 'Produce', rank: 10 }]))
  await database.insert(allergenTable).values(insertValues(allergenTable, [{ code: 'GLUTEN', label: 'Gluten' }, { code: 'LACTOSE', label: 'Lactose' }]))
  await database.insert(dishTypeTable).values(insertValues(dishTypeTable, [{ code: 'MAIN', label: 'Main', rank: 10 }]))
  await database.insert(ingredientTable).values(insertValues(ingredientTable, [
    { id: LEEK_ID, name: 'Leek', sourceFoodId: 'one:1', defaultAisleCode: 'produce', defaultUnitCode: 'g', kcal: new Decimal('30'), kind: 'INGREDIENT' as const },
    { id: ONION_ID, name: 'Onion', sourceFoodId: null, defaultAisleCode: 'produce', defaultUnitCode: 'g', dietRank: 0, kcal: null, kind: null },
  ]))
  await database.insert(ingredientUnitTable).values(insertValues(ingredientUnitTable, [
    { ingredientId: LEEK_ID, unitCode: 'g' },
    { ingredientId: LEEK_ID, unitCode: 'kg' },
  ]))
  await database.insert(recipeTable).values(insertValues(recipeTable, [{ createdByUserId: authorId, id: RECIPE_ID, difficulty: 1, dishTypeCode: 'MAIN', title: 'Leek tart' }]))
  await database.insert(recipeIngredientTable).values(insertValues(recipeIngredientTable, [
    { ingredientId: LEEK_ID, recipeId: RECIPE_ID, position: 1, quantity: new Decimal('200'), unitCode: 'g' },
  ]))
}

// The administrator, another user, Alice, and her recipe.
const launch = async (drizzleService: DrizzleService) => {
  const client = await createAuthClient(drizzleService)
  const device = createPasskeyDevice()
  const alice = await client.signUp(ALICE, device)
  const admin = await client.signUp(ADMIN_EMAIL, createPasskeyDevice())

  await insertCatalogue(drizzleService, alice.userId)

  return {
    ...client,
    admin,
    alice,
    device,
    asAdmin: async (method: Method, url: string, options: Omit<SendOptions, 'token'> = {}) => {
      return client.send(method, url, { ...options, token: admin.accessToken })
    },
  }
}

describe('administration', () => {
  it('should refuse every route without a session, to a guest and to an account that is not an administrator', async ({ drizzleService }) => {
    expect.hasAssertions()

    const { app, send, signUp, startAsGuest } = await createAuthClient(drizzleService)
    const guest = await startAsGuest()
    const alice = await signUp(ALICE, createPasskeyDevice())
    const { paths } = createOpenApiDocument(app)
    const routes = Object.entries(paths).filter(([path]) => {
      return path.startsWith('/admin')
    }).flatMap(([path, operations]) => {
      return METHODS.filter((method) => {
        return Object.hasOwn(operations, method.toLowerCase())
      }).map((method) => {
        return { method, url: path.split('{id}').join(LEEK_ID) }
      })
    })

    const ask = async (method: Method, url: string, token?: string) => {
      return send(method, url, { token, ...(method === 'PATCH' && { payload: {} }) })
    }

    expect(routes).toHaveLength(11)

    for (const { method, url } of routes) {
      // eslint-disable-next-line no-await-in-loop -- The transaction of the test has one connection.
      const answers = [await ask(method, url), await ask(method, url, guest.accessToken), await ask(method, url, alice.accessToken)]

      expect(answers.map(({ status }) => {
        return `${method} ${url} ${status}`
      })).toStrictEqual([`${method} ${url} 401`, `${method} ${url} 403`, `${method} ${url} 403`])
    }
  })

  it('should count what it manages', async ({ drizzleService }) => {
    expect.assertions(1)

    const { asAdmin, startAsGuest } = await launch(drizzleService)

    await startAsGuest()

    await expect(asAdmin('GET', '/admin/summary')).resolves.toMatchObject({
      body: { accountCount: 2, guestCount: 1, ingredientCount: 2, recipeCount: 1, unknownAllergenCount: 0, unknownDietCount: 1 },
      status: 200,
    })
  })

  describe('ingredients', () => {
    it('should list the ingredients, filtered and page by page', async ({ drizzleService }) => {
      expect.assertions(5)

      const { asAdmin } = await launch(drizzleService)

      const names = async (query: string) => {
        const { body } = await asAdmin('GET', `/admin/ingredients?${query}`)

        return body
      }

      const onion = expect.objectContaining({ name: 'Onion' }) as unknown

      await expect(names('q=LÉE')).resolves.toStrictEqual({ items: [leek], nextCursor: null })
      await expect(names('toReview=DIET')).resolves.toStrictEqual({ items: [leek], nextCursor: null })
      await expect(names('kind=PREPARED')).resolves.toStrictEqual({ items: [], nextCursor: null })

      const firstPage = await names('limit=1')

      assert(typeof firstPage === 'object' && firstPage !== null && 'nextCursor' in firstPage && typeof firstPage.nextCursor === 'string')

      const cursor = encodeURIComponent(firstPage.nextCursor)

      await expect(names(`limit=1&cursor=${cursor}`)).resolves.toStrictEqual({ items: [onion], nextCursor: null })
      await expect(asAdmin('GET', `/admin/ingredients?q=other&cursor=${cursor}`)).resolves.toMatchObject({ status: 422 })
    })

    it('should correct an ingredient as of the version read, and mark it curated', async ({ drizzleService }) => {
      expect.assertions(5)

      const { asAdmin } = await launch(drizzleService)
      const payload = { name: 'Leek, raw', allergens: { LACTOSE: 'UNKNOWN' }, defaultUnitCode: 'kg', diet: 'VEGAN', fiber: 2.5, kcal: null }
      const corrected = { ...leek, ...payload, allergens: { GLUTEN: 'ABSENT', LACTOSE: 'UNKNOWN' }, curatedAt: expect.any(String) as unknown }

      await expect(asAdmin('GET', LEEK_URL)).resolves.toMatchObject({ body: leek, headers: { etag: '"1"' } })

      const answer = await asAdmin('PATCH', LEEK_URL, { ifMatch: '"1"', payload })

      expect(answer.body).toStrictEqual(corrected)
      expect(answer.headers.etag).toBe('"2"')
      // The retry of an update whose response was lost, then a change as of a version no longer current.
      await expect(asAdmin('PATCH', LEEK_URL, { ifMatch: '"1"', payload })).resolves.toMatchObject({ headers: { etag: '"2"' }, status: 200 })
      await expect(asAdmin('PATCH', LEEK_URL, { ifMatch: '"1"', payload: { kcal: 31 } })).resolves.toMatchObject({ status: 412 })
    })

    it.for([
      { case: 'the name of another one', code: 'ingredient-name-taken', payload: { name: 'ONION' }, status: 409 },
      { case: 'a unit it does not have', code: 'validation-failed', payload: { defaultUnitCode: 'piece' }, status: 422 },
      { case: 'an unknown aisle', code: 'validation-failed', payload: { defaultAisleCode: 'garden' }, status: 422 },
      { case: 'a negative value', code: 'validation-failed', payload: { kcal: -1 }, status: 422 },
    ])('should refuse $case', async ({ code, payload, status }, { drizzleService }) => {
      expect.assertions(1)

      const { asAdmin } = await launch(drizzleService)

      await expect(asAdmin('PATCH', LEEK_URL, { ifMatch: '"1"', payload })).resolves.toMatchObject({ body: { code }, status })
    })

    it('should delete an ingredient only when nothing uses it', async ({ drizzleService }) => {
      expect.assertions(3)

      const { asAdmin } = await launch(drizzleService)

      await expect(asAdmin('DELETE', LEEK_URL)).resolves.toMatchObject({ body: { code: 'ingredient-in-use' }, status: 409 })
      await expect(asAdmin('DELETE', `/admin/ingredients/${ONION_ID}`)).resolves.toMatchObject({ status: 204 })
      await expect(asAdmin('DELETE', `/admin/ingredients/${ONION_ID}`)).resolves.toMatchObject({ status: 404 })
    })
  })

  describe('recipes', () => {
    it('should list the recipes by title or author', async ({ drizzleService }) => {
      expect.assertions(3)

      const { alice, asAdmin } = await launch(drizzleService)
      const found = { items: [expect.objectContaining({ id: RECIPE_ID, authorEmail: ALICE, ratingAverage: null, ratingCount: 0, title: 'Leek tart' }) as unknown], nextCursor: null }

      await expect(asAdmin('GET', '/admin/recipes?q=TART')).resolves.toMatchObject({ body: found })
      await expect(asAdmin('GET', `/admin/recipes?q=alice&authorId=${alice.userId}`)).resolves.toMatchObject({ body: found })
      await expect(asAdmin('GET', '/admin/recipes?q=soup')).resolves.toMatchObject({ body: { items: [] } })
    })

    it('should change then delete the recipe of another user', async ({ drizzleService }) => {
      expect.assertions(3)

      const { alice, asAdmin } = await launch(drizzleService)

      await expect(asAdmin('PATCH', RECIPE_URL, { ifMatch: '"1"', payload: { title: 'Tart' } }))
        .resolves.toMatchObject({ body: { authorId: alice.userId, title: 'Tart' }, headers: { etag: '"2"' } })
      await expect(asAdmin('DELETE', RECIPE_URL)).resolves.toMatchObject({ status: 204 })
      await expect(asAdmin('GET', '/admin/recipes')).resolves.toMatchObject({ body: { items: [] } })
    })
  })

  describe('users', () => {
    it('should list the accounts and the guests apart', async ({ drizzleService }) => {
      expect.assertions(2)

      const { alice, asAdmin, startAsGuest } = await launch(drizzleService)
      const guest = await startAsGuest()

      await expect(asAdmin('GET', '/admin/users?q=ALICE')).resolves.toMatchObject({
        body: { items: [{ id: alice.userId, name: 'Test', email: ALICE, lastActiveAt: expect.any(String) as unknown, recipeCount: 1 }] },
      })
      await expect(asAdmin('GET', '/admin/users?kind=GUEST')).resolves.toMatchObject({ body: { items: [{ id: guest.userId, name: null, email: null }] } })
    })

    it('should sign an account out of every device, and refuse it for a guest', async ({ drizzleService }) => {
      expect.assertions(3)

      const { alice, asAdmin, send, startAsGuest } = await launch(drizzleService)
      const guest = await startAsGuest()

      await expect(asAdmin('DELETE', `/admin/users/${alice.userId}/sessions`)).resolves.toMatchObject({ status: 204 })
      await expect(send('GET', '/me', { token: alice.accessToken })).resolves.toMatchObject({ status: 401 })
      await expect(asAdmin('DELETE', `/admin/users/${guest.userId}/sessions`)).resolves.toMatchObject({ body: { code: 'account-required' }, status: 409 })
    })

    it('should delete another account, whose recipes stay, and not its own', async ({ drizzleService }) => {
      expect.assertions(5)

      const { admin, alice, asAdmin, device, signIn } = await launch(drizzleService)

      await expect(asAdmin('DELETE', `/admin/users/${alice.userId}`)).resolves.toMatchObject({ status: 204 })
      await expect(signIn(device)).resolves.toMatchObject({ status: 403 })
      await expect(asAdmin('GET', '/admin/recipes')).resolves.toMatchObject({ body: { items: [{ authorEmail: null, title: 'Leek tart' }] } })
      await expect(asAdmin('DELETE', `/admin/users/${admin.userId}`)).resolves.toMatchObject({ body: { code: 'own-account' }, status: 409 })
      await expect(asAdmin('DELETE', `/admin/users/${LEEK_ID}`)).resolves.toMatchObject({ status: 404 })
    })
  })
})

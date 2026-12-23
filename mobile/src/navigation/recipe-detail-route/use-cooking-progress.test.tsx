import { describe, expect, it } from 'vitest'

import { fireEvent, screen, waitFor } from '@/test-utilities'

import { RECIPE_ID, renderDetail, stubApi } from './recipe-detail-stub'
import { useCookingProgress } from './use-cooking-progress'

const SESSION_ID = '019b0f7e-0000-7000-8000-0000000000f1'
const UUID_V7 = /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u
const SESSION_IN_PATH = /\/cooking-sessions\/(?<id>[^/]+)\//u
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u

/** The requests sent to `METHOD /path`, any session id matching `:id`. */
const requestsTo = (fetchStub: ReturnType<typeof stubApi>, route: string) => {
  return fetchStub.mock.calls.flatMap(([request]) => {
    const { pathname } = new URL(request.url)
    const path = pathname.replace(/(?<=\/cooking-sessions\/)[^/]+/u, ':id')

    return `${request.method} ${path}` === route ? [request] : []
  })
}

/** Stubs the API with a session in progress, its only step checked for the version of the recipe shown. */
const stubSession = (handlers: Parameters<typeof stubApi>[0] = {}) => {
  return stubApi({
    [`GET /me/recipes/${RECIPE_ID}/cooking-session`]: () => {
      return Response.json({
        id: SESSION_ID,
        recipeId: RECIPE_ID,
        abandonedAt: null,
        checkedIngredientIds: [],
        checkedStepPositions: [1],
        finishedAt: null,
        recipeVersion: 1,
        servings: 4,
      })
    },
    ...handlers,
  })
}

describe(useCookingProgress, () => {
  it('should offer to resume the session in progress', async () => {
    expect.assertions(1)

    stubSession()

    await renderDetail()

    await expect(screen.findByText('Reprendre · 1 / 1')).resolves.toBeOnTheScreen()
  })

  it('should open a session with the first check, then send the checks by ingredient id and step position', async () => {
    expect.assertions(5)

    const fetchStub = stubApi()

    await renderDetail()
    await fireEvent.press(await screen.findByText('Commencer la recette'))
    await fireEvent.press(screen.getByText('Mélanger la farine et les œufs.'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/progress')).toHaveLength(1)
    })

    const [opening] = requestsTo(fetchStub, 'POST /me/cooking-sessions')
    const [progress] = requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/progress')
    const id = SESSION_IN_PATH.exec(progress.url)?.groups?.id

    expect(id).toMatch(UUID_V7)
    await expect(opening.clone().json()).resolves.toStrictEqual({ id, recipeId: RECIPE_ID, servings: 4 })

    const sent: unknown = await progress.clone().json()

    expect(sent).toHaveProperty('changedAt', expect.stringMatching(INSTANT))
    expect(sent).toMatchObject({ checkedIngredientIds: [], checkedStepPositions: [1], recipeVersion: 1 })
  })

  it('should abandon the session once the restart is confirmed', async () => {
    expect.assertions(2)

    const fetchStub = stubSession()

    await renderDetail()
    await fireEvent.press(await screen.findByText('Recommencer'))
    await fireEvent.press(screen.getAllByText('Recommencer')[1])

    await expect(screen.findByText('Commencer la recette')).resolves.toBeOnTheScreen()

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'DELETE /me/cooking-sessions/:id')).toHaveLength(1)
    })
  })

  it('should finish the session with the recipe', async () => {
    expect.assertions(2)

    const fetchStub = stubSession()

    await renderDetail()
    await fireEvent.press(await screen.findByText('Reprendre · 1 / 1'))
    await fireEvent.press(screen.getByText('Terminer'))
    await fireEvent.press(await screen.findByText('Ignorer'))

    await expect(screen.findByText('Commencer la recette')).resolves.toBeOnTheScreen()

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/finished')).toHaveLength(1)
    })
  })

  it('should record the recipe as cooked when finished without any check, in a session opened then', async () => {
    expect.assertions(3)

    const fetchStub = stubApi()

    await renderDetail()
    await fireEvent.press(await screen.findByText('Commencer la recette'))
    await fireEvent.press(screen.getByText('Terminer'))
    await fireEvent.press(await screen.findByText('Ignorer'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/finished')).toHaveLength(1)
    })

    const [opening] = requestsTo(fetchStub, 'POST /me/cooking-sessions')
    const [finishing] = requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/finished')
    const id = SESSION_IN_PATH.exec(finishing.url)?.groups?.id

    expect(id).toMatch(UUID_V7)
    await expect(opening.clone().json()).resolves.toStrictEqual({ id, recipeId: RECIPE_ID, servings: 4 })
  })

  it('should finish a session whose creation failed, once created', async () => {
    expect.assertions(2)

    let creationCount = 0
    const fetchStub = stubApi({
      'POST /me/cooking-sessions': async (request) => {
        creationCount += 1

        return creationCount === 1
          ? Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
              headers: { 'Content-Type': 'application/problem+json' },
              status: 500,
            })
          : Response.json(await request.json(), { status: 201 })
      },
    })

    await renderDetail()
    await fireEvent.press(await screen.findByText('Commencer la recette'))
    await fireEvent.press(screen.getByText('Mélanger la farine et les œufs.'))
    await screen.findByText('La progression n\'a pas pu être enregistrée. Vérifiez la connexion.')
    await fireEvent.press(screen.getByText('Terminer'))
    await fireEvent.press(await screen.findByText('Ignorer'))

    await waitFor(() => {
      expect(requestsTo(fetchStub, 'PUT /me/cooking-sessions/:id/finished')).toHaveLength(1)
    })

    expect(requestsTo(fetchStub, 'POST /me/cooking-sessions')).toHaveLength(2)
  })

  it('should keep the checks and say so when they cannot be saved', async () => {
    expect.assertions(2)

    stubSession({
      'PUT /me/cooking-sessions/:id/progress': () => {
        return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
          headers: { 'Content-Type': 'application/problem+json' },
          status: 500,
        })
      },
    })

    await renderDetail()
    await fireEvent.press(await screen.findByText('Reprendre · 1 / 1'))
    await fireEvent.press(screen.getByText('Farine'))

    await expect(screen.findByText('La progression n\'a pas pu être enregistrée. Vérifiez la connexion.')).resolves.toBeOnTheScreen()
    expect(screen.getByText('1 / 1 étapes')).toBeOnTheScreen()
  })
})

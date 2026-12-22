import { describe, expect, it } from 'vitest'

import { fireEvent, screen, within } from '@/test-utilities'

import { RECIPE_ID, renderDetail, stubApi } from './recipe-detail-stub'
import { useReviews } from './use-reviews'

const RATING_ROUTE = `GET /me/recipes/${RECIPE_ID}/rating`

/** The bodies of the ratings sent. */
const ratingBodies = async (fetchStub: ReturnType<typeof stubApi>) => {
  return Promise.all(fetchStub.mock.calls.flatMap(([request]) => {
    return (request.method === 'PUT' && request.url.endsWith('/rating')) ? [request.clone().json() as Promise<unknown>] : []
  }))
}

describe(useReviews, () => {
  it('should show the average on the photo and in « Avis »', async () => {
    expect.assertions(2)

    stubApi({
      [RATING_ROUTE]: () => {
        return Response.json({ recipeId: RECIPE_ID, ratingAverage: 4.5, ratingCount: 2, remark: 'Parfait', value: 4 })
      },
    })

    await renderDetail()

    await expect(screen.findByText('4,5 · 2 notes')).resolves.toBeOnTheScreen()
    expect(screen.getByText('« Parfait »')).toBeOnTheScreen()
  })

  it('should rate the recipe at a tap and show the review at once', async () => {
    expect.assertions(2)

    const fetchStub = stubApi()

    await renderDetail()
    await fireEvent.press(within(await screen.findByLabelText('Votre note')).getAllByRole('button')[2])

    await expect(screen.findByText('Modifier mon avis')).resolves.toBeOnTheScreen()

    await expect(ratingBodies(fetchStub)).resolves.toMatchObject([{ remark: null, value: 3 }])
  })

  it('should put the review back and say why when the API refuses it', async () => {
    expect.assertions(2)

    stubApi({
      [`PUT /me/recipes/${RECIPE_ID}/rating`]: () => {
        throw new TypeError('Network request failed')
      },
    })

    await renderDetail()
    await fireEvent.press(within(await screen.findByLabelText('Votre note')).getAllByRole('button')[2])

    await expect(screen.findByText('L\'avis n\'a pas pu être enregistré. Vérifiez la connexion et réessayez.')).resolves.toBeOnTheScreen()
    expect(screen.getByText('Touchez une étoile pour noter. Vous pourrez ajouter une remarque.')).toBeOnTheScreen()
  })

  it('should remove the review from « Votre avis »', async () => {
    expect.assertions(2)

    const fetchStub = stubApi({
      [RATING_ROUTE]: () => {
        return Response.json({ recipeId: RECIPE_ID, ratingAverage: 4, ratingCount: 1, remark: null, value: 4 })
      },
    })

    await renderDetail()
    await fireEvent.press(await screen.findByText('Modifier mon avis'))
    await fireEvent.press(screen.getByText('Supprimer mon avis'))

    await expect(screen.findByText('Touchez une étoile pour noter. Vous pourrez ajouter une remarque.')).resolves.toBeOnTheScreen()
    await expect(ratingBodies(fetchStub)).resolves.toMatchObject([{ remark: null, value: null }])
  })
})

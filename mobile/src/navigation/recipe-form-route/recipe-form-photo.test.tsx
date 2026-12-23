import { PermissionStatus as Status } from 'expo'
import { getCameraPermissionsAsync, launchImageLibraryAsync } from 'expo-image-picker'
import { Linking } from 'react-native'
import { describe, expect, it, vi } from 'vitest'

import { fireEvent, screen, waitFor } from '@/test-utilities'

import { createdRecipe, expectDetail, fillAndSubmit, PHOTO_ID, photoHandler, photoIdOf, pickPhoto, preconditionFailedResponse, recipe, RECIPE_ID, recipeHandlers, renderEdition, renderForm, stubApi, UUID_V7 } from './recipe-form-stub'

describe('the photo of a recipe form', () => {
  it('should send the photo, then the recipe that takes it', async () => {
    expect.hasAssertions()

    const requests: Array<{ body: unknown; route: string; }> = []

    stubApi({
      ...photoHandler(async (request, id) => {
        requests.push({ body: await request.text(), route: `photo ${id} ${request.headers.get('Content-Type') ?? ''}` })

        return new Response(null, { status: 204 })
      }),
      'POST /recipes': async (request) => {
        requests.push({ body: await request.json(), route: 'recipe' })

        return Response.json(createdRecipe, { status: 201 })
      },
    })

    await renderForm()
    await pickPhoto('file:///tarte.heic')
    await fillAndSubmit()

    await waitFor(() => {
      expect(screen.getByLabelText('Compte')).toBeVisible()
    })

    const photoId = photoIdOf(requests[1]?.body)

    expect(photoId).toMatch(UUID_V7)
    expect(requests[0]).toStrictEqual({ body: 'file:///tarte.heic.jpg', route: `photo ${photoId} image/jpeg` })
  })

  it('should keep the form after a failure, and send the photo again under the same id', async () => {
    expect.hasAssertions()

    const ids: string[] = []

    stubApi({
      ...photoHandler((_, id) => {
        ids.push(id)

        if (ids.length === 1) {
          throw new TypeError('Network request failed')
        }

        return new Response(null, { status: 204 })
      }),
      'POST /recipes': () => {
        return Response.json(createdRecipe, { status: 201 })
      },
    })

    await renderForm()
    await pickPhoto('file:///tarte.jpg')
    await fillAndSubmit()

    await expect(screen.findByText('Enregistrement impossible. Vérifiez la connexion et réessayez.')).resolves.toBeVisible()

    await fireEvent.press(screen.getByText('Enregistrer'))

    await waitFor(() => {
      expect(screen.getByLabelText('Compte')).toBeVisible()
    })

    expect(ids).toHaveLength(2)
    expect(ids[1]).toBe(ids[0])
  })

  it('should ask for another photo when the API refuses it', async () => {
    expect.assertions(1)

    stubApi(photoHandler(() => {
      return Response.json({ status: 415, title: 'Unsupported Media Type', type: 'about:blank' }, {
        headers: { 'Content-Type': 'application/problem+json' },
        status: 415,
      })
    }))

    await renderForm()
    await pickPhoto('file:///tarte.jpg')
    await fillAndSubmit()

    await expect(screen.findByText('La photo n’a pas pu être envoyée. Choisissez-en une autre.')).resolves.toBeOnTheScreen()
  })

  it('should ask for another photo when it can no longer be read', async () => {
    expect.assertions(1)

    stubApi()

    await renderForm()
    await pickPhoto('file:///missing.jpg')
    await fillAndSubmit()

    await expect(screen.findByText('La photo n’a pas pu être envoyée. Choisissez-en une autre.')).resolves.toBeOnTheScreen()
  })

  it('should say a camera refused before has to be allowed in the system settings', async () => {
    expect.assertions(2)

    const openSettings = vi.spyOn(Linking, 'openSettings').mockResolvedValue()

    vi.mocked(getCameraPermissionsAsync).mockResolvedValueOnce({ canAskAgain: false, expires: 'never', granted: false, status: Status.DENIED })
    stubApi()

    await renderForm()
    await fireEvent.press(screen.getByLabelText('Ajouter une photo'))
    await fireEvent.press(await screen.findByText('Prendre une photo'))

    await expect(screen.findByText('Appareil photo désactivé')).resolves.toBeVisible()

    await fireEvent.press(screen.getByText('Réglages'))

    expect(openSettings).toHaveBeenCalledExactlyOnceWith()
  })

  it('should say when the photo chosen cannot be opened', async () => {
    expect.assertions(1)

    vi.mocked(launchImageLibraryAsync).mockRejectedValueOnce(new Error('Cannot load the photo'))
    stubApi()

    await renderForm()
    await fireEvent.press(screen.getByLabelText('Ajouter une photo'))
    await fireEvent.press(await screen.findByText('Choisir dans la photothèque'))

    await expect(screen.findByText('Photo illisible')).resolves.toBeVisible()
  })

  it('should send another photo once, before the patch, even over the latest version', async () => {
    expect.hasAssertions()

    const requests: string[] = []
    const withPhoto = { ...recipe, photoId: PHOTO_ID, photoUrl: `/photos/${PHOTO_ID}?size=large` }

    stubApi({
      ...recipeHandlers(() => {
        return requests.length < 2 ? '"3"' : '"5"'
      }, () => {
        return withPhoto
      }),
      ...photoHandler(() => {
        requests.push('photo')

        return new Response(null, { status: 204 })
      }),
      [`PATCH /recipes/${RECIPE_ID}`]: async (request) => {
        requests.push(`patch ${photoIdOf(await request.json()) === PHOTO_ID ? 'old' : 'new'}`)

        return requests.length === 2 ? preconditionFailedResponse() : Response.json(withPhoto, { headers: [['ETag', '"6"']] })
      },
    })

    await renderEdition()
    await pickPhoto('file:///tarte.jpg', 'Remplacer la photo')
    await fireEvent.press(screen.getByText('Enregistrer'))
    await fireEvent.press(await screen.findByText('Garder ma version'))
    await expectDetail()

    expect(requests).toStrictEqual(['photo', 'patch new', 'patch new'])
  })

  it('should remove the photo', async () => {
    expect.hasAssertions()

    const patches: unknown[] = []

    stubApi({
      ...recipeHandlers(() => {
        return '"3"'
      }, () => {
        return { ...recipe, photoId: PHOTO_ID, photoUrl: `/photos/${PHOTO_ID}?size=large` }
      }),
      [`PATCH /recipes/${RECIPE_ID}`]: async (request) => {
        patches.push(await request.json())

        return Response.json(recipe, { headers: [['ETag', '"4"']] })
      },
    })

    await renderEdition()
    await fireEvent.press(screen.getByLabelText('Retirer la photo'))
    await fireEvent.press(screen.getByText('Enregistrer'))
    await expectDetail()

    expect(patches).toStrictEqual([expect.objectContaining({ photoId: null })])
  })
})

import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import { FoodPreferencesRoute } from './food-preferences-route'

const API_URL = 'https://api.test'
const CELERY_ID = '019b0f7e-0000-7000-8000-0000000000c1'

describe(FoodPreferencesRoute, () => {
  it('should suggest the ingredients matching the typed name, and avoid the one picked', async () => {
    expect.assertions(2)

    client.setConfig({ baseURL: API_URL })

    const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async () => {
      return Response.json({ items: [{ id: CELERY_ID, name: 'Céleri', defaultAisleCode: 'produce', defaultUnitCode: 'g', unitCodes: ['g'] }], nextCursor: null })
    })

    vi.stubGlobal('fetch', fetchStub)

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account', 'foodPreferences') })
    await fireEvent.changeText(screen.getByLabelText('Ajouter un ingrédient à éviter'), 'cél')
    await fireEvent.press(await screen.findByText('Céleri'))

    expect(screen.getByLabelText('Retirer Sans céleri')).toBeOnTheScreen()
    expect(fetchStub.mock.calls.map(([request]) => {
      return request.url
    })).toContain(`${API_URL}/ingredients?limit=20&q=c%C3%A9l`)
  })
})

import { clearLastNotificationResponse, requestPermissionsAsync, scheduleNotificationAsync, useLastNotificationResponse } from 'expo-notifications'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { notificationResponse } from '@/reminders/notification-response-stub'
import { client } from '@/services/api/gen/.kubb/client'
import { fireEvent, screen, setOnline, waitFor, within } from '@/test-utilities'
import { toSystemDate } from '@/utils/system-dates'

import { renderNavigator, tabState } from '../render-navigator'

import { InventoryRoute } from './inventory-route'

import type { Staple } from '@/services/api/gen/types/Staple'
import type { StockItem } from '@/services/api/gen/types/StockItem'

/** A write sent to the API, with its JSON body. */
type SentWrite = { body: unknown; method: string; path: string; }

const API_URL = 'https://api.test'
const BUTTER_ID = '019b0f7e-0000-7000-8000-0000000005a1'
const BUTTER_INGREDIENT = '019b0f7e-0000-7000-8000-0000000000b1'
const SALT_INGREDIENT = '019b0f7e-0000-7000-8000-0000000000b2'
const CREAM_INGREDIENT = '019b0f7e-0000-7000-8000-0000000000b3'
const FENNEL_INGREDIENT = '019b0f7e-0000-7000-8000-0000000000b4'

const butter: StockItem = {
  id: BUTTER_ID,
  ingredientId: BUTTER_INGREDIENT,
  name: 'Beurre',
  bestBefore: null,
  locationCode: 'fridge',
  quantity: 250,
  unitCode: 'g',
}
const salt: Staple = { ingredientId: SALT_INGREDIENT, name: 'Sel' }

const NAMES = new Map([[BUTTER_INGREDIENT, 'Beurre'], [CREAM_INGREDIENT, 'Crème fraîche'], [SALT_INGREDIENT, 'Sel']])

const page = (items: unknown[]) => {
  return Response.json({ items, nextCursor: null })
}

const problemResponse = () => {
  return Response.json({ status: 500, title: 'Internal Server Error', type: 'about:blank' }, {
    headers: { 'Content-Type': 'application/problem+json' },
    status: 500,
  })
}

const REFERENCE_DATA = new Map<string, unknown[]>([
  ['/aisle-kinds', [{ code: 'dairy', defaultStorageLocationCode: 'fridge', label: 'Crèmerie', rank: 20 }, { code: 'grocery', defaultStorageLocationCode: 'pantry', label: 'Épicerie', rank: 50 }]],
  ['/ingredients', [{ id: CREAM_INGREDIENT, name: 'Crème fraîche', defaultAisleCode: 'dairy', defaultUnitCode: 'cl' }]],
  ['/storage-location-kinds', [{ code: 'fridge', label: 'Frigo', rank: 10 }, { code: 'pantry', label: 'Placard', rank: 30 }]],
  ['/units', [{ abbreviation: 'g', code: 'g', dimension: 'MASS', label: 'gramme' }, { abbreviation: 'cl', code: 'cl', dimension: 'VOLUME', label: 'centilitre' }]],
])

/** Dismisses the open item sheet, as a swipe or its close button does. */
const closeItemSheet = async () => {
  await fireEvent(screen.getByText('Retirer du stock'), 'dismiss')
}

/** A JSON object, as the fake API keeps it. */
type JsonObject = { [key: string]: unknown; }

/** The JSON body of a request, as the client sent it. */
const bodyOf = async (request: Request): Promise<JsonObject> => {
  const body: unknown = await request.clone().json()

  if (typeof body !== 'object' || body === null) {
    throw new Error(`Expected a JSON object from ${request.method} ${request.url}`)
  }

  return { ...body }
}

/** Adds cream to use in two days. */
const addDatedCream = async () => {
  await fireEvent.changeText(await screen.findByLabelText('Ajouter au stock'), 'crè')
  await fireEvent.press(await screen.findByText('Crème fraîche'))
  await fireEvent.changeText(screen.getByLabelText('Quantité'), '20')
  await fireEvent.press(screen.getByText('Choisir une date'))
  await fireEvent(screen.getByTestId('date-picker'), 'valueChange', {}, toSystemDate(Temporal.Now.plainDateISO().add({ days: 2 })))
  await fireEvent.press(screen.getByText('Ajouter'))
}

/** The text of each notification scheduled so far. */
const scheduledBodies = () => {
  return vi.mocked(scheduleNotificationAsync).mock.calls.map(([{ content }]) => {
    return content.body
  })
}

const renderRoute = async () => {
  await renderNavigator({ initialState: tabState('inventory') })
}

/** A stock that the writes change, behind the reference data; `refuse` answers a 500 to `METHOD /path`. */
class FakeStockApi {

  private items: JsonObject[]

  private readonly refuse: string | undefined

  private staples: JsonObject[]

  public readonly writes: SentWrite[] = []

  public constructor(items: StockItem[], staples: Staple[], refuse?: string) {
    this.refuse = refuse
    this.items = [...items]
    this.staples = [...staples]
  }

  private read(path: string) {
    const collections = new Map<string, unknown[]>([...REFERENCE_DATA, ['/me/staples', this.staples], ['/me/stock-items', this.items]])
    const items = collections.get(path)

    if (items === undefined) {
      throw new Error(`Unexpected GET ${path}`)
    }

    return page(items)
  }

  private async write(request: Request, path: string): Promise<Response> {
    if (path === '/ingredients') {
      return Response.json({ id: FENNEL_INGREDIENT, name: 'Fenouil', defaultAisleCode: 'grocery', defaultUnitCode: 'g', unitCodes: ['g'] }, { status: 201 })
    }

    if (request.method === 'POST') {
      const batch = await bodyOf(request)
      const created = { ...batch, name: typeof batch.ingredientId === 'string' ? NAMES.get(batch.ingredientId) : undefined }

      this.items = [...this.items, created]

      return Response.json(created, { status: 201 })
    }

    if (request.method === 'DELETE') {
      const id = path.split('/').at(-1)

      this.items = this.items.filter((item) => {
        return item.id !== id
      })

      return new Response(null, { status: 204 })
    }

    const { staple } = await bodyOf(request)
    const ingredientId = path.split('/', 4)[3] ?? ''
    const others = this.staples.filter((listed) => {
      return listed.ingredientId !== ingredientId
    })

    this.staples = staple === true ? [...others, { ingredientId, name: NAMES.get(ingredientId) ?? '' }] : others

    return new Response(null, { status: 204 })
  }

  public async answer(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url)

    if (request.method === 'GET') {
      return this.read(pathname)
    }

    const route = `${request.method} ${pathname}`

    this.writes.push({ body: request.method === 'DELETE' ? undefined : await bodyOf(request), method: request.method, path: pathname })

    return route === this.refuse ? problemResponse() : this.write(request, pathname)
  }

}

/** Points the client at `API_URL` and serves a fake stock; returns the writes sent, in order. */
const stubApi = ({ items = [butter], refuse, staples = [salt] }: { items?: StockItem[]; refuse?: string; staples?: Staple[]; } = {}) => {
  client.setConfig({ baseURL: API_URL })

  const api = new FakeStockApi(items, staples, refuse)

  vi.stubGlobal('fetch', vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    return api.answer(request)
  }))

  return api.writes
}

describe(InventoryRoute, () => {
  it('should open the sheet of the item pressed on the home, each time', async () => {
    expect.assertions(1)

    stubApi({ items: [{ ...butter, bestBefore: Temporal.Now.plainDateISO().add({ days: 1 }).toString() }] })

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Beurre'))
    await closeItemSheet()
    await fireEvent.press(screen.getByRole('tab', { name: 'Accueil' }))
    await fireEvent.press(await screen.findByText('Beurre'))

    await expect(screen.findByText('Retirer du stock')).resolves.toBeOnTheScreen()
  })

  it('should list the batches by location and the basics as chips', async () => {
    expect.assertions(3)

    stubApi()

    await renderRoute()

    await expect(screen.findByRole('header', { name: 'Frigo' })).resolves.toBeOnTheScreen()
    expect(screen.getByText('Beurre')).toBeOnTheScreen()
    expect(screen.getByLabelText('Retirer Sel')).toBeOnTheScreen()
  })

  it('should open the shopping list from the empty stock', async () => {
    expect.assertions(1)

    stubApi({ items: [], staples: [] })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Ouvrir les courses'))

    expect(screen.getByRole('tab', { name: 'Courses', selected: true })).toBeVisible()
  })

  it('should add a known ingredient at the location of its aisle', async () => {
    expect.assertions(3)

    const writes = stubApi({ items: [] })

    await renderRoute()
    await fireEvent.changeText(await screen.findByLabelText('Ajouter au stock'), 'crè')
    await fireEvent.press(await screen.findByText('Crème fraîche'))

    expect(screen.getByText('Proposé d’après le rayon de l’ingrédient.')).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Quantité'), '20')
    await fireEvent.press(screen.getByText('Ajouter'))

    expect(writes).toMatchObject([
      { body: { ingredientId: CREAM_INGREDIENT, bestBefore: null, locationCode: 'fridge', quantity: 20, unitCode: 'cl' }, method: 'POST', path: '/me/stock-items' },
    ])
    await expect(screen.findByText('Crème fraîche')).resolves.toBeOnTheScreen()
  })

  it('should start an item from an ingredient created from the typed text, at the location of its aisle', async () => {
    expect.assertions(2)

    const writes = stubApi({ items: [] })

    await renderRoute()
    await fireEvent.changeText(await screen.findByLabelText('Ajouter au stock'), 'Fenouil')
    await fireEvent.press(await screen.findByText('Créer « Fenouil »'))
    await fireEvent.press(screen.getByText('Au poids'))
    await fireEvent.press(screen.getByText('Unité par défaut'))
    await fireEvent.press(screen.getByText('g'))
    await fireEvent.press(screen.getByText('Créer'))

    await expect(screen.findByText('Proposé d’après le rayon de l’ingrédient.')).resolves.toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText('Quantité'), '300')
    await fireEvent.press(screen.getByText('Ajouter'))

    expect(writes).toMatchObject([
      { body: { name: 'Fenouil', defaultAisleCode: 'grocery', defaultUnitCode: 'g', measures: ['MASS'] }, method: 'POST', path: '/ingredients' },
      { body: { ingredientId: FENNEL_INGREDIENT, locationCode: 'pantry', quantity: 300, unitCode: 'g' }, method: 'POST', path: '/me/stock-items' },
    ])
  })

  it('should send the changes of a batch in one write once its sheet closes', async () => {
    expect.assertions(2)

    const writes = stubApi()

    await renderRoute()
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '125')
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '100')

    expect(writes).toStrictEqual([])

    await closeItemSheet()

    await waitFor(() => {
      expect(writes).toMatchObject([{ body: { quantity: 100, unitCode: 'g' }, method: 'PATCH', path: `/me/stock-items/${BUTTER_ID}` }])
    })
  })

  it('should bring a removed batch back under a new id', async () => {
    expect.assertions(4)

    const writes = stubApi()

    await renderRoute()
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent.press(screen.getByText('Retirer du stock'))
    await closeItemSheet()

    expect(screen.queryByText('Beurre')).toBeNull()

    await fireEvent.press(within(screen.getByTestId('removed-toast')).getByText('Annuler'))

    await expect(screen.findByText('Beurre')).resolves.toBeOnTheScreen()
    expect(writes).toMatchObject([
      { method: 'DELETE', path: `/me/stock-items/${BUTTER_ID}` },
      { body: { ingredientId: BUTTER_INGREDIENT, locationCode: 'fridge', quantity: 250, unitCode: 'g' }, method: 'POST' },
    ])
    expect(writes[1]).not.toMatchObject({ body: { id: BUTTER_ID } })
  })

  it('should make a batch a basic, then remove it from the stock', async () => {
    expect.assertions(2)

    const writes = stubApi({ staples: [] })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent(screen.getByRole('switch'), 'valueChange', true)

    await expect(screen.findByLabelText('Retirer Beurre')).resolves.toBeOnTheScreen()
    expect(writes).toMatchObject([
      { body: { staple: true }, method: 'PUT', path: `/me/ingredient-preferences/${BUTTER_INGREDIENT}/staple` },
      { method: 'DELETE', path: `/me/stock-items/${BUTTER_ID}` },
    ])
  })

  it('should no longer count a removed basic as present', async () => {
    expect.assertions(2)

    const writes = stubApi()

    await renderRoute()
    await fireEvent.press(await screen.findByLabelText('Retirer Sel'))

    expect(screen.queryByLabelText('Retirer Sel')).toBeNull()
    expect(writes).toMatchObject([{ body: { staple: false }, method: 'PUT', path: `/me/ingredient-preferences/${SALT_INGREDIENT}/staple` }])
  })

  it('should put a batch back and say so when its removal fails', async () => {
    expect.assertions(2)

    stubApi({ refuse: `DELETE /me/stock-items/${BUTTER_ID}` })

    await renderRoute()
    await fireEvent.press(await screen.findByText('Beurre'))
    await fireEvent.press(screen.getByText('Retirer du stock'))
    await closeItemSheet()

    await expect(screen.findByText("Le stock n'a pas pu être modifié. Vérifiez la connexion et réessayez.")).resolves.toBeOnTheScreen()
    expect(screen.getByText('Beurre')).toBeOnTheScreen()
  })

  it('should ask the system for the notifications from « Recevoir un rappel ? », then schedule the reminders of the stock', async () => {
    expect.hasAssertions()

    stubApi({ items: [] })

    await renderRoute()
    await addDatedCream()
    await fireEvent.press(await screen.findByText('Activer les rappels'))

    expect(requestPermissionsAsync).toHaveBeenCalledExactlyOnceWith()

    await waitFor(() => {
      expect(scheduledBodies()).toContain('Crème fraîche')
    })
  })

  it('should say the reminders are off after « Plus tard », and not offer them again', async () => {
    expect.assertions(3)

    stubApi({ items: [] })

    await renderRoute()
    await addDatedCream()
    await fireEvent.press(await screen.findByText('Plus tard'))
    await fireEvent.press(await screen.findByText('Crème fraîche'))

    // The add sheet stays mounted with its last draft, so the caption shows in both sheets.
    expect(screen.getAllByText('Rappels désactivés. Activez les notifications dans les réglages.')).not.toHaveLength(0)

    await closeItemSheet()

    expect(screen.queryByText('Recevoir un rappel ?')).toBeNull()
    expect(requestPermissionsAsync).not.toHaveBeenCalled()
  })

  it('should open the stock from « Ouvrir le stock » of an expiry reminder', async () => {
    expect.assertions(2)

    stubApi()
    vi.mocked(useLastNotificationResponse).mockReturnValue(notificationResponse({ actionIdentifier: 'openStock' }))
    onTestFinished(() => {
      vi.mocked(useLastNotificationResponse).mockReturnValue(null)
    })

    await renderNavigator({ initialState: tabState('planning') })

    await expect(screen.findByLabelText('Ajouter au stock')).resolves.toBeOnTheScreen()
    expect(clearLastNotificationResponse).toHaveBeenCalledExactlyOnceWith()
  })

  it('should keep showing the stock it read once offline, read-only', async () => {
    expect.assertions(2)

    stubApi()

    await renderRoute()
    await screen.findByText('Beurre')
    await setOnline(false)

    expect(screen.getByText(/^Hors ligne · stock du/u)).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText('Retirer Sel'))

    expect(screen.getByText('Indisponible hors ligne')).toBeOnTheScreen()
  })

  it('should show an error offline when it never read the stock', async () => {
    expect.assertions(1)

    stubApi()

    await setOnline(false)
    await renderRoute()

    expect(screen.getByText('Impossible de charger le stock')).toBeOnTheScreen()
  })
})

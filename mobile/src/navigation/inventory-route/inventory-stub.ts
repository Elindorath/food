import { vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { apiUnits } from '@/services/api/units-stub'
import { fireEvent, screen } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

import type { Staple } from '@/services/api/gen/types/Staple'
import type { StockItem } from '@/services/api/gen/types/StockItem'

/** A write sent to the API, with its JSON body. */
type SentWrite = { body: unknown; method: string; path: string; }

const API_URL = 'https://api.test'
const HTTP_CREATED = 201
const HTTP_NO_CONTENT = 204
const STAPLE_PATH = /^\/me\/ingredient-preferences\/(?<ingredientId>[^/]+)\/staple$/u
const INGREDIENTS_PATH = '/ingredients'
const CREAM = 'Crème fraîche'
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

const NAMES = new Map([[BUTTER_INGREDIENT, 'Beurre'], [CREAM_INGREDIENT, CREAM], [SALT_INGREDIENT, 'Sel']])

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
  ['/storage-location-kinds', [{ code: 'fridge', label: 'Frigo', rank: 10 }, { code: 'pantry', label: 'Placard', rank: 30 }]],
  ['/units', apiUnits],
  [INGREDIENTS_PATH, [{ id: CREAM_INGREDIENT, name: CREAM, defaultAisleCode: 'dairy', defaultUnitCode: 'cl' }]],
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

  private async addBatch(request: Request) {
    const batch = await bodyOf(request)
    const created = { ...batch, name: typeof batch.ingredientId === 'string' ? NAMES.get(batch.ingredientId) : undefined }

    this.items = [...this.items, created]

    return Response.json(created, { status: HTTP_CREATED })
  }

  private async changeStaple(request: Request, path: string) {
    const { staple } = await bodyOf(request)
    const ingredientId = STAPLE_PATH.exec(path)?.groups?.ingredientId ?? ''
    const others = this.staples.filter((listed) => {
      return listed.ingredientId !== ingredientId
    })

    this.staples = staple === true ? [...others, { ingredientId, name: NAMES.get(ingredientId) ?? '' }] : others

    return new Response(null, { status: HTTP_NO_CONTENT })
  }

  private read(path: string) {
    const collections = new Map<string, unknown[]>([...REFERENCE_DATA, ['/me/staples', this.staples], ['/me/stock-items', this.items]])
    const items = collections.get(path)

    if (items === undefined) {
      throw new Error(`Unexpected GET ${path}`)
    }

    return page(items)
  }

  private removeBatch(path: string) {
    const id = path.split('/').at(-1)

    this.items = this.items.filter((item) => {
      return item.id !== id
    })

    return new Response(null, { status: HTTP_NO_CONTENT })
  }

  private async write(request: Request, path: string): Promise<Response> {
    if (path === INGREDIENTS_PATH) {
      return Response.json({ id: FENNEL_INGREDIENT, name: 'Fenouil', defaultAisleCode: 'grocery', defaultUnitCode: 'g', unitCodes: ['g'] }, { status: HTTP_CREATED })
    }

    if (request.method === 'POST') {
      return this.addBatch(request)
    }

    return request.method === 'DELETE' ? this.removeBatch(path) : this.changeStaple(request, path)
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

export { butter, BUTTER_ID, BUTTER_INGREDIENT, closeItemSheet, CREAM_INGREDIENT, FENNEL_INGREDIENT, renderRoute, SALT_INGREDIENT, stubApi }

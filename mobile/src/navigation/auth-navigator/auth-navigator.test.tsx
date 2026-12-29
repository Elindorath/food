import { Passkey } from 'react-native-passkey'
import { describe, expect, it, vi } from 'vitest'

import { client } from '@/services/api/gen/.kubb/client'
import { storeDataOwner } from '@/session/data-owner'
import { getSessionState, openSession } from '@/session/session'
import { guestTokens, sessionTokens, unauthorized, USER_ID } from '@/session/session-stub'
import { sessionTransport } from '@/session/session-transport'
import { fireEvent, screen, waitFor } from '@/test-utilities'

import { renderNavigator, tabState } from '../render-navigator'

type Handler = (request: Request) => Promise<Response> | Response

const EMAIL = 'alice@example.com'
const CODE = '123456'
const CODE_LABEL = 'Code à 6 chiffres'
const EMPTY = { items: [], nextCursor: null, stocked: [] }

const created = {
  id: 'cred',
  rawId: 'cred',
  response: { attestationObject: 'YXR0', clientDataJSON: 'ZGF0YQ' },
}

const accepted = () => {
  return new Response(null, { status: 202 })
}

const askCode = async () => {
  await openSignIn()
  await fireEvent.press(await screen.findByText('Créer un compte'))
  await fireEvent.changeText(await screen.findByLabelText('Prénom'), 'Alice')
  await fireEvent.changeText(screen.getByLabelText('Adresse e-mail'), ` ${EMAIL} `)
  await fireEvent.press(screen.getByText('Recevoir un code'))
}

const enterCode = async () => {
  await fireEvent.changeText(await screen.findByLabelText(CODE_LABEL), CODE)
  await fireEvent.press(screen.getByText('Continuer'))
}

const forbidden = (code: string) => {
  return () => {
    return Response.json({ code, status: 403 }, { status: 403 })
  }
}

const opened = () => {
  return Response.json(sessionTokens(), { status: 201 })
}

const openSignIn = async () => {
  await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account') })
  await fireEvent.press(screen.getByText('Se connecter ou créer un compte'))
}

const passkeyOptions = () => {
  return Response.json({ rpId: 'localhost', challenge: 'Y2hh' })
}

const pathOf = ({ url }: Request) => {
  const { pathname } = new URL(url)

  return pathname
}

/** Answers each request by `METHOD /path`; the reads of the other screens find nothing. */
const stubApi = (handlers: { [route: string]: Handler; } = {}) => {
  client.setConfig({ baseURL: 'https://api.test', transport: sessionTransport })

  const routes = new Map<string, Handler>(Object.entries({
    'POST /sessions': opened,
    'POST /sessions/passkey-options': passkeyOptions,
    'POST /sign-up': opened,
    'POST /sign-up/email-code': accepted,
    'POST /sign-up/passkey-options': passkeyOptions,
    'GET /me': () => {
      return Response.json({ id: USER_ID, name: 'Alice Martin', email: EMAIL })
    },
    ...handlers,
  }))

  const fetchStub = vi.fn<(request: Request) => Promise<Response>>(async (request) => {
    const handler = routes.get(`${request.method} ${pathOf(request)}`)

    return handler === undefined ? Response.json(EMPTY) : handler(request)
  })

  vi.stubGlobal('fetch', fetchStub)

  return {
    bodiesTo: async (path: string): Promise<unknown[]> => {
      return Promise.all(fetchStub.mock.calls.filter(([request]) => {
        return pathOf(request) === path
      }).map(async ([request]) => {
        return request.clone().json() as Promise<unknown>
      }))
    },
  }
}

describe('AuthNavigator', () => {
  it('should sign in with a passkey, and show the account', async () => {
    expect.assertions(3)

    stubApi()
    vi.mocked(Passkey.get).mockResolvedValueOnce({ id: 'cred', response: { authenticatorData: 'YXV0', clientDataJSON: 'ZGF0YQ', signature: 'c2ln' } })

    await openSignIn()
    await fireEvent.press(await screen.findByText('Se connecter avec une passkey'))

    await expect(screen.findByText('Alice Martin')).resolves.toBeOnTheScreen()
    expect(screen.queryByText('Se connecter à Food')).toBeNull()
    expect(getSessionState().session).toStrictEqual(sessionTokens())
  })

  it('should say nothing when the user cancels, and explain a refusal', async () => {
    expect.assertions(2)

    stubApi({ 'POST /sessions': forbidden('passkey-rejected') })
    vi.mocked(Passkey.get)
      .mockRejectedValueOnce({ error: 'UserCancelled' })
      .mockResolvedValueOnce({ id: 'cred', response: { authenticatorData: 'YXV0', clientDataJSON: 'ZGF0YQ', signature: 'c2ln' } })

    await openSignIn()
    await fireEvent.press(await screen.findByText('Se connecter avec une passkey'))

    expect(screen.queryByRole('alert')).toBeNull()

    await fireEvent.press(screen.getByText('Se connecter avec une passkey'))

    await expect(screen.findByText(/^Cette passkey n’a pas été acceptée/u)).resolves.toBeOnTheScreen()
  })

  it('should create an account from a code, asking again for a cancelled passkey without another code', async () => {
    expect.assertions(4)

    const api = stubApi()

    vi.mocked(Passkey.create).mockRejectedValueOnce({ error: 'UserCancelled' })
      .mockResolvedValueOnce(created)

    await askCode()
    await enterCode()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Continuer' })).toBeEnabled()
    })
    await fireEvent.press(screen.getByText('Continuer'))

    await expect(screen.findByText('Alice Martin')).resolves.toBeOnTheScreen()
    await expect(api.bodiesTo('/sign-up/passkey-options')).resolves.toStrictEqual([{ name: 'Alice', code: CODE, email: EMAIL }])
    await expect(api.bodiesTo('/sign-up')).resolves.toMatchObject([{ name: 'Alice', credential: { id: 'cred', type: 'public-key' }, email: EMAIL }])
  })

  it('should explain a wrong code', async () => {
    expect.assertions(1)

    stubApi({ 'POST /sign-up/passkey-options': forbidden('email-code-rejected') })

    await askCode()
    await enterCode()

    await expect(screen.findByText(/^Code incorrect ou expiré/u)).resolves.toBeOnTheScreen()
  })

  it('should not send a code to a wrong address', async () => {
    expect.assertions(2)

    const api = stubApi()

    await openSignIn()
    await fireEvent.press(await screen.findByText('Passkey perdue ? Récupérer mon compte'))
    await fireEvent.changeText(await screen.findByLabelText('Adresse e-mail'), 'alice')
    await fireEvent.press(screen.getByText('Recevoir un code'))

    expect(screen.getByText('Cette adresse e-mail n’est pas valide.')).toBeOnTheScreen()
    await expect(api.bodiesTo('/account-recovery/email-code')).resolves.toStrictEqual([])
  })

  it('should recover an account from a code', async () => {
    expect.assertions(2)

    const api = stubApi({
      'POST /account-recovery': opened,
      'POST /account-recovery/email-code': accepted,
      'POST /account-recovery/passkey-options': passkeyOptions,
    })

    vi.mocked(Passkey.create).mockResolvedValueOnce(created)

    await openSignIn()
    await fireEvent.press(await screen.findByText('Passkey perdue ? Récupérer mon compte'))
    await fireEvent.changeText(await screen.findByLabelText('Adresse e-mail'), EMAIL)
    await fireEvent.press(screen.getByText('Recevoir un code'))
    await enterCode()

    await expect(screen.findByText('Alice Martin')).resolves.toBeOnTheScreen()
    await expect(api.bodiesTo('/account-recovery/passkey-options')).resolves.toStrictEqual([{ code: CODE, email: EMAIL }])
  })

  it('should open by itself once the session of the account has ended', async () => {
    expect.assertions(1)

    stubApi({ 'GET /me/recipes': unauthorized })
    storeDataOwner(USER_ID)

    await renderNavigator()

    await expect(screen.findByText('Se connecter à Food')).resolves.toBeOnTheScreen()
  })

  it.for([
    ['home', 'Impossible de charger l’accueil'],
    ['recipes', 'Impossible de charger vos recettes'],
    ['planning', 'Impossible de charger le planning'],
    ['shoppingList', 'Impossible de charger la liste'],
    ['inventory', 'Impossible de charger le stock'],
  ])('should invite to sign in on the tab %s, rather than show an error, once the sign-in is closed', async ([tab, error]) => {
    expect.assertions(3)

    stubApi(Object.fromEntries(['meal-plan-entries', 'recent-searches', 'recipes', 'shopping-list', 'stock-items'].map((resource) => {
      return [`GET /me/${resource}`, unauthorized]
    })))

    storeDataOwner(USER_ID)

    await renderNavigator({ initialState: tabState(tab) })
    await fireEvent.press(await screen.findByLabelText('Fermer'))

    await expect(screen.findByText('Votre session a pris fin')).resolves.toBeOnTheScreen()
    expect(screen.queryByText(error)).toBeNull()

    await fireEvent.press(screen.getByText('Se reconnecter'))

    await expect(screen.findByText('Se connecter à Food')).resolves.toBeOnTheScreen()
  })

  it('should go on without an account once its session has ended', async () => {
    expect.assertions(3)

    stubApi({
      'GET /me/recipes': ({ headers }) => {
        return headers.has('authorization') ? Response.json(EMPTY) : unauthorized()
      },
      'POST /sessions/guest': () => {
        return Response.json(guestTokens(), { status: 201 })
      },
    })
    storeDataOwner(USER_ID)

    await renderNavigator()
    await fireEvent.press(await screen.findByText('Continuer sans compte'))

    await waitFor(() => {
      expect(getSessionState()).toStrictEqual({ session: guestTokens(), signInRequest: 'none' })
    })

    expect(screen.queryByText('Se connecter à Food')).toBeNull()
    expect(screen.queryByText('Votre session a pris fin')).toBeNull()
  })

  it('should ask a guest to confirm before opening an account that replaces their data', async () => {
    expect.assertions(4)

    stubApi()
    openSession(guestTokens(1, '019b0f7e-0000-7000-8000-00000000000b'))
    vi.mocked(Passkey.get).mockResolvedValueOnce({ id: 'cred', response: { authenticatorData: 'YXV0', clientDataJSON: 'ZGF0YQ', signature: 'c2ln' } })

    await openSignIn()

    expect(screen.queryByText('Continuer sans compte')).toBeNull()

    await fireEvent.press(await screen.findByText('Se connecter avec une passkey'))

    expect(screen.getByText('Ouvrir un compte existant ?')).toBeOnTheScreen()
    expect(getSessionState().session?.isGuest).toBe(true)

    await fireEvent.press(screen.getByText('Continuer'))

    await expect(screen.findByText('Alice Martin')).resolves.toBeOnTheScreen()
  })

  it('should sign out from the account', async () => {
    expect.assertions(2)

    stubApi()
    openSession(sessionTokens())

    await renderNavigator({ initialState: tabState('home', 'homeRoot', 'account') })
    await fireEvent.press(await screen.findByText('Se déconnecter'))

    await expect(screen.findByText('Se connecter ou créer un compte')).resolves.toBeOnTheScreen()
    expect(getSessionState().session).toBeUndefined()
  })
})

import { useSyncExternalStore } from 'react'

/** `#/ingredients/<id>?q=leek`: `section` and `id` from the path, the filters of a list from the query. */
type Route = { query: URLSearchParams; section: string; id?: string; }

// The path and the query; the section and the identifier
const PART_COUNT = 2

const goTo = (path: string) => {
  location.hash = routeOf(path)
}

const parseRoute = (hash: string): Route => {
  const [path = '', query] = hash.replace(/^#\/?/u, '').split('?', PART_COUNT)
  const [section = '', id] = path.split('/', PART_COUNT)

  return { ...(id !== undefined && { id }), query: new URLSearchParams(query), section }
}

const readHash = () => {
  return location.hash
}

const routeOf = (path: string, query?: URLSearchParams) => {
  const text = query?.toString() ?? ''

  return text === '' ? `#/${path}` : `#/${path}?${text}`
}

/** Changes the filters of the list shown, without a new entry in the history for each letter typed. */
const setQuery = (section: string, query: URLSearchParams) => {
  history.replaceState(null, '', routeOf(section, query))
  dispatchEvent(new HashChangeEvent('hashchange'))
}

const subscribe = (listener: () => void) => {
  addEventListener('hashchange', listener)

  return () => {
    removeEventListener('hashchange', listener)
  }
}

const useRoute = () => {
  return parseRoute(useSyncExternalStore(subscribe, readHash))
}

export { goTo, parseRoute, routeOf, setQuery, useRoute }
export type { Route }

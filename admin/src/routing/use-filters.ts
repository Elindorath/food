import { setQuery, useRoute } from './use-route'

/** The filters of a list, kept in the address: going back to the list finds them again. */
export const useFilters = (section: string) => {
  const { query } = useRoute()

  return {
    change: (filter: string, value: string) => {
      const next = new URLSearchParams(query)

      if (value === '') {
        next.delete(filter)
      } else {
        next.set(filter, value)
      }

      setQuery(section, next)
    },
    read: (filter: string) => {
      return query.get(filter) ?? ''
    },
  }
}

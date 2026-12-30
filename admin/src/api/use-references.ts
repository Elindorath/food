import { queryOptions, useQuery } from '@tanstack/react-query'

import { listAisleKinds } from './gen/clients/listAisleKinds'
import { listDishTypes } from './gen/clients/listDishTypes'
import { listUnits } from './gen/clients/listUnits'
import { keys } from './keys'

// The most the API gives in a page: each of these lists holds a few dozen lines.
const LIMIT = 100

type Labelled = { code: string; label: string; }

/** The label of a code; the code itself while the labels load, or once it is retired. */
const labelOf = (items: readonly Labelled[] | undefined, code: string) => {
  return items?.find((item) => {
    return item.code === code
  })?.label ?? code
}

const readReferences = async () => {
  const query = { limit: LIMIT }
  const [aisles, dishTypes, units] = await Promise.all([listAisleKinds({ query }).unwrap(), listDishTypes({ query }).unwrap(), listUnits({ query }).unwrap()])

  return { aisles: aisles.items, dishTypes: dishTypes.items, units: units.items }
}

const toOptions = (items: readonly Labelled[] = []) => {
  return items.map(({ code, label }) => {
    return { label, value: code }
  })
}

const referencesQueryOptions = queryOptions({ queryFn: readReferences, queryKey: keys.references, staleTime: Number.POSITIVE_INFINITY })

const useReferences = () => {
  return useQuery(referencesQueryOptions).data
}

export { labelOf, toOptions, useReferences }

import { plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { readStateOf } from '@/services/api/use-read-state'
import { useShoppingList } from '@/services/api/use-shopping-list'
import { useShoppingQueue } from '@/services/api/use-shopping-queue'
import { useIsOnline } from '@/services/network/use-is-online'

/** The list from `from` to `until`, dated of its last read while the API is out of reach, and the changes it refused. */
export const useShownList = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  const list = useShoppingList(from, until)
  const { dismissRefused, isApiUnreachable, refused } = useShoppingQueue()
  const isOnline = useIsOnline()

  return {
    ...readStateOf(list, isOnline && !isApiUnreachable),
    changeError: useRefusalMessage(refused),
    dismissChangeError: dismissRefused,
    items: list.data?.items ?? [],
    stocked: list.data?.stocked ?? [],
    retry: () => {
      void list.refetch()
    },
  }
}

/** The message naming the item whose change the API refused, or counting them; undefined without any. */
const useRefusalMessage = (names: string[]) => {
  const { t } = useLingui()
  const name = names.at(0)

  if (name === undefined) {
    return undefined
  }

  return names.length === 1 ? t`Modification refusée : ${name}` : t`${plural(names.length, { other: 'Modifications refusées : # articles' })}`
}

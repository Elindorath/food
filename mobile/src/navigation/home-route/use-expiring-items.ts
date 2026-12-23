import { useLingui } from '@lingui/react/macro'

import { toExpiringItems } from '@/components/home/home'
import { useStock } from '@/services/api/use-stock'
import { useUnits } from '@/services/api/use-units'

/** The batches to use soon on `today`, undefined until the stock is read. */
export const useExpiringItems = (today: Temporal.PlainDate) => {
  const { i18n } = useLingui()
  const { data: items } = useStock()
  const { data: units = [] } = useUnits()

  return items && toExpiringItems(items, { i18n, today, units })
}

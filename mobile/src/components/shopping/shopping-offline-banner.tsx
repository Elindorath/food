import { Banner } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { formatDateTime } from '@/utils/formatters'

type ShoppingOfflineBannerProps = {

  /** Date of the shown list. */
  readonly since: Temporal.Instant;
}

export const ShoppingOfflineBanner = ({ since }: ShoppingOfflineBannerProps) => {
  const { i18n, t } = useLingui()

  return (
    <Banner
      message={t`Vous pouvez cocher et ajouter des articles : vos changements seront enregistrés au retour du réseau.`}
      title={t`Hors ligne · liste du ${ph({ date: formatDateTime(i18n, since) })}`}
      variant="warning"
    />
  )
}

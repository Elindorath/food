import { Banner } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { formatDateTime } from '@/utils/formatters'

type HomeOfflineBannerProps = {

  /** Date of the shown data. */
  readonly since: Temporal.Instant;
}

const HomeOfflineBanner = ({ since }: HomeOfflineBannerProps) => {
  const { i18n, t } = useLingui()

  return (
    <Banner
      message={t`Le planning, le stock et vos recettes restent consultables ; les idées de recettes reviendront avec le réseau.`}
      title={t`Hors ligne · données du ${ph({ date: formatDateTime(i18n, since) })}`}
      variant="warning"
    />
  )
}

export { HomeOfflineBanner }

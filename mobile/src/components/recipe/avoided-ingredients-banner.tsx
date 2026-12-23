import { Banner } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { regionalLocale } from '@/i18n'

import type { I18n } from '@lingui/core'

type AvoidedIngredientsBannerProps = {

  /** Names of the recipe's ingredients to avoid, in its order; the banner shows none without any. */
  readonly names: string[];
}

/** Warns that the recipe has ingredients the food preferences avoid. */
const AvoidedIngredientsBanner = ({ names }: AvoidedIngredientsBannerProps) => {
  const { i18n, t } = useLingui()

  return names.length === 0 ? null : <Banner message={formatAvoidedIngredients(i18n, names)} title={t`Contient un ingrédient à éviter`} variant="warning" />
}

/** @returns e.g. « Beurre et lait, exclus de vos préférences. » */
const formatAvoidedIngredients = (i18n: I18n, names: string[]) => {
  const listFormat = new Intl.ListFormat(regionalLocale(i18n.locale), { type: 'conjunction' })
  const list = listFormat.format(names.map((name, index) => {
    return index === 0 ? name : name.toLocaleLowerCase(i18n.locale)
  }))

  return i18n._(msg`${list}, ${plural(names.length, { one: 'exclu', other: 'exclus' })} de vos préférences.`)
}

export { AvoidedIngredientsBanner, formatAvoidedIngredients }

import { ListItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { formatQuantity } from '@/utils/formatters'

import type { ListItemTone } from '@food/design-system'

export type IngredientRowProps = {
  readonly name: string;
  readonly quantity: number | string;
  readonly unit: string;

  /** What the stock covers of it, e.g. « Manque 75 g ». */
  readonly caption?: string;
  readonly showDivider?: boolean;
  readonly testID?: string;
  readonly tone?: ListItemTone;
}

export const IngredientRow = ({ name, testID, caption, quantity, showDivider, tone, unit }: IngredientRowProps) => {
  const { i18n } = useLingui()

  return (
    <ListItem
      caption={caption}
      showCaptionIcon={caption !== undefined}
      showDivider={showDivider}
      suffix={unit}
      testID={testID}
      tone={tone}
      value={typeof quantity === 'number' ? formatQuantity(i18n, quantity) : quantity}
    >
      {name}
    </ListItem>
  )
}

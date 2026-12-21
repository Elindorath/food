import { ListItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { formatQuantity } from '@/utils/formatters'

export type IngredientRowProps = {
  readonly name: string;
  readonly quantity: number | string;
  readonly unit: string;
  readonly showDivider?: boolean;
  readonly testID?: string;
}

export const IngredientRow = ({ name, testID, quantity, showDivider, unit }: IngredientRowProps) => {
  const { i18n } = useLingui()

  return (
    <ListItem showDivider={showDivider} suffix={unit} testID={testID} value={typeof quantity === 'number' ? formatQuantity(i18n, quantity) : quantity}>
      {name}
    </ListItem>
  )
}

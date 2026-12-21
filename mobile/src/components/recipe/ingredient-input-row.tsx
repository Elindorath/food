import { IconButton, Input, Select, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

export type IngredientInputRowProps = {
  readonly name: string;
  readonly onQuantityChange: (quantity: string) => void;
  readonly quantity: string;
  readonly hasQuantityError?: boolean;
  readonly hasUnitError?: boolean;
  readonly isUnitOpen?: boolean;
  readonly onRemove?: () => void;
  readonly onUnitPress?: () => void;
  readonly testID?: string;

  /** Abbreviation of the chosen unit. */
  readonly unit?: string;
}

export const IngredientInputRow = ({
  name,
  testID,
  hasQuantityError = false,
  hasUnitError = false,
  isUnitOpen = false,
  onQuantityChange,
  onRemove,
  onUnitPress,
  quantity,
  unit,
}: IngredientInputRowProps) => {
  const { t } = useLingui()

  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.name}>
        <Text>
          {name}
        </Text>
      </View>
      <View style={styles.quantity}>
        <Input
          accessibilityLabel={t`Quantité de ${name}`}
          error={hasQuantityError ? '' : undefined}
          keyboardType="decimal-pad"
          onChangeText={onQuantityChange}
          placeholder={t`Qté`}
          value={quantity}
        />
      </View>
      <View style={styles.unit}>
        <Select
          error={hasUnitError ? '' : undefined}
          onPress={onUnitPress}
          open={isUnitOpen}
          placeholder={t`Unité`}
          value={unit}
        />
      </View>
      <IconButton accessibilityLabel={t`Retirer ${name}`} icon="x" onPress={onRemove} />
    </View>
  )
}

const QUANTITY_WIDTH = 60
const UNIT_WIDTH = 112

const styles = StyleSheet.create({
  name: {
    flex: 1,
  },
  quantity: {
    width: QUANTITY_WIDTH,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2'],
  },
  unit: {
    width: UNIT_WIDTH,
  },
})

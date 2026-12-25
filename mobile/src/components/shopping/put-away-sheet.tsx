import { BottomSheet, Divider, Select, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { labelOf } from '@/account/settings'
import { ChoiceList } from '@/components/choice-list'
import { FALLBACK_LOCATION } from '@/components/stock/stock'
import { useSheetInsets } from '@/hooks/use-sheet-insets'

import { formatItemQuantity } from './shopping'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { LocationOption, StockLocation } from '@/components/stock/stock'

import type { Aisle, ShoppingItem } from './shopping'

export type PutAwaySheetProps = {

  /** Where the items of each aisle are usually put away, by aisle code. */
  readonly aisleLocations: Map<Aisle, StockLocation>;

  /** The checked items. */
  readonly items: ShoppingItem[];
  readonly locations: LocationOption[];
  readonly onDismiss: () => void;

  /** Location of each item, by id. */
  readonly onPutAway: (locations: { [id: string]: StockLocation; }) => void;
  readonly units: UnitOption[];
  readonly visible: boolean;
}

type PutAwayItemsProps = {
  readonly items: ShoppingItem[];
  readonly locationOf: (item: ShoppingItem) => StockLocation;
  readonly locations: LocationOption[];
  readonly onPick: (id: string) => void;
  readonly units: UnitOption[];
}

/** Moves the checked items to the stock, each to a location proposed from its aisle. Locations open in the same sheet. */
export const PutAwaySheet = ({ aisleLocations, items, locations, onDismiss, onPutAway, units, visible }: PutAwaySheetProps) => {
  const { t } = useLingui()
  const insets = useSheetInsets()
  const [chosen, setChosen] = useState<{ [id: string]: StockLocation | undefined; }>({})
  const [pickingId, setPickingId] = useState<string>()

  const locationOf = (item: ShoppingItem) => {
    return chosen[item.id] ?? aisleLocations.get(item.aisle) ?? FALLBACK_LOCATION
  }

  const picking = items.find(({ id }) => {
    return id === pickingId
  })
  const count = items.length

  const close = () => {
    setChosen({})
    setPickingId(undefined)
    onDismiss()
  }

  const choose = (id: string, location: StockLocation) => {
    setChosen((current) => {
      return { ...current, [id]: location }
    })
    setPickingId(undefined)
  }

  return (
    <BottomSheet
      actions={
        picking === undefined
          ? [
              { label: t`Plus tard`, onPress: close },
              {
                label: t`Ranger (${count})`,
                onPress: () => {
                  onPutAway(Object.fromEntries(items.map((item) => {
                    return [item.id, locationOf(item)]
                  })))
                  close()
                },
              },
            ]
          : undefined
      }
      bottomInset={insets.bottom}
      onBack={
        picking === undefined
          ? undefined
          : () => {
              setPickingId(undefined)
            }
      }
      onDismiss={close}
      title={picking === undefined ? t`Ranger les courses` : picking.name}
      topInset={insets.top}
      visible={visible}
    >
      {
        picking === undefined
          ? <PutAwayItems items={items} locationOf={locationOf} locations={locations} onPick={setPickingId} units={units} />
          : (
              <ChoiceList
                onSelect={
                  (location) => {
                    choose(picking.id, location)
                  }
                }
                options={locations}
                selected={locationOf(picking)}
              />
            )
      }
    </BottomSheet>
  )
}

/** The checked items, each with the location it goes to. */
const PutAwayItems = ({ items, locationOf, locations, onPick, units }: PutAwayItemsProps) => {
  const { i18n } = useLingui()

  return (
    <View style={styles.list}>
      <Text textColor="secondary" variant="bodySmall">
        <Trans>
          {'Les articles cochés passent dans le stock. Vérifiez où vous les rangez.'}
        </Trans>
      </Text>
      <View>
        {
          items.map((item) => {
            const quantity = formatItemQuantity(i18n, item, units)

            return (
              <View key={item.id}>
                <View style={styles.row}>
                  <View style={styles.text}>
                    <Text>
                      {item.name}
                    </Text>
                    {
                      quantity !== '' && (
                        <Text textColor="secondary" variant="caption">
                          {quantity}
                        </Text>
                      )
                    }
                  </View>
                  <View style={styles.location}>
                    <Select
                      onPress={
                        () => {
                          onPick(item.id)
                        }
                      }
                      testID={`location-${item.id}`}
                      value={labelOf(locations, locationOf(item))}
                    />
                  </View>
                </View>
                <Divider />
              </View>
            )
          })
        }
      </View>
    </View>
  )
}

const LOCATION_FIELD_WIDTH = 150

const styles = StyleSheet.create({
  list: {
    gap: spacing['3'],
  },
  location: {
    width: LOCATION_FIELD_WIDTH,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
    paddingVertical: spacing['2'],
  },
  text: {
    flex: 1,
  },
})

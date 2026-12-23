import { ContentSection, InputChip, ListItem, spacing, Text } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { parseQuantity } from '@/components/recipe/recipe-form'
import { toShownAmount } from '@/components/recipe/shown-quantity'
import { formatShortDate } from '@/utils/formatters'

import { CookWithStock } from './cook-with-stock'
import { groupByLocation, isExpiringSoon } from './stock'

import type { UnitOption } from '@/components/recipe/recipe-form'

import type { LocationOption, StockItem } from './stock'

export type InventoryListsProps = {
  readonly items: StockItem[];
  readonly locations: LocationOption[];
  readonly onOpenItem: (item: StockItem) => void;
  readonly onRemoveBasic: (item: StockItem) => void;

  /** Day the dates are compared with. */
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];
  readonly onCookWithStock?: () => void;
}

type InventoryItemProps = {
  readonly isLast: boolean;
  readonly item: StockItem;
  readonly onOpen: (item: StockItem) => void;
  readonly today: Temporal.PlainDate;
  readonly units: UnitOption[];
}

/** The items expiring soon, the other items by location, and the basics. */
export const InventoryLists = ({ items, locations, onCookWithStock, onOpenItem, onRemoveBasic, today, units }: InventoryListsProps) => {
  const { t } = useLingui()
  const stocked = items.filter((item) => {
    return !item.isBasic
  })
  const basics = items.filter((item) => {
    return item.isBasic
  })
  const expiring = stocked.filter((item) => {
    return isExpiringSoon(item, today)
  })
  const others = stocked.filter((item) => {
    return !isExpiringSoon(item, today)
  })

  return (
    <>
      {
        expiring.length > 0 && (
          <ContentSection title={t`À consommer bientôt`}>
            {
              expiring.map((item, index) => {
                return (
                  <InventoryItem
                    isLast={index === expiring.length - 1}
                    item={item}
                    key={item.id}
                    onOpen={onOpenItem}
                    today={today}
                    units={units}
                  />
                )
              })
            }
            {onCookWithStock !== undefined && <CookWithStock onPress={onCookWithStock} />}
          </ContentSection>
        )
      }
      {
        groupByLocation(locations, others).map(({ items: group, label, location }) => {
          return (
            <ContentSection key={location} title={label}>
              {
                group.map((item, index) => {
                  return (
                    <InventoryItem
                      isLast={index === group.length - 1}
                      item={item}
                      key={item.id}
                      onOpen={onOpenItem}
                      today={today}
                      units={units}
                    />
                  )
                })
              }
            </ContentSection>
          )
        })
      }
      {
        basics.length > 0 && (
          <ContentSection title={t`Basiques`}>
            <View style={styles.basics}>
              <Text textColor="secondary" variant="bodySmall">
                <Trans>
                  {'Toujours considérés comme présents : ils ne vont jamais dans la liste de courses.'}
                </Trans>
              </Text>
              <View style={styles.chips}>
                {
                  basics.map((item) => {
                    return (
                      <InputChip
                        key={item.id}
                        onRemove={
                          () => {
                            onRemoveBasic(item)
                          }
                        }
                      >
                        {item.name}
                      </InputChip>
                    )
                  })
                }
              </View>
            </View>
          </ContentSection>
        )
      }
    </>
  )
}

/** An item with its quantity and date, flagged when it expires soon. */
const InventoryItem = ({ isLast, item, onOpen, today, units }: InventoryItemProps) => {
  const { i18n, t } = useLingui()
  const isExpiring = isExpiringSoon(item, today)
  const quantity = parseQuantity(item.quantity ?? '')
  const amount = quantity === undefined ? undefined : toShownAmount(i18n, { quantity, unitCode: item.unitCode ?? '' }, { units })

  return (
    <ListItem
      caption={
        item.expiresOn && (isExpiring
          ? t`À consommer avant le ${ph({ date: formatShortDate(i18n, item.expiresOn) })}`
          : t`Jusqu’au ${ph({ date: formatShortDate(i18n, item.expiresOn) })}`)
      }
      onPress={
        () => {
          onOpen(item)
        }
      }
      showCaptionIcon={isExpiring}
      showDivider={!isLast}
      suffix={amount?.unit?.abbreviation}
      testID={`item-${item.id}`}
      tone={isExpiring ? 'warning' : 'neutral'}
      trailingIcon="chevronRight"
      value={amount?.quantity}
    >
      {item.name}
    </ListItem>
  )
}

const styles = StyleSheet.create({
  basics: {
    gap: spacing['3'],
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})

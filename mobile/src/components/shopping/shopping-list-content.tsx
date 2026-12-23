import { Button, ChecklistItem, ContentSection, Disclosure, EmptyState, ListItem, spacing } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { PutAwaySheet } from './put-away-sheet'
import { formatItemQuantity, formatItemSource, formatStockSummary, groupByAisle } from './shopping'
import { ShoppingItemAutocomplete } from './shopping-item-autocomplete'
import { ShoppingListSkeleton } from './shopping-list-skeleton'
import { ShoppingPeriod } from './shopping-period'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { LocationOption, StockLocation } from '@/components/stock/stock'

import type { Aisle, AisleOption, ShoppingItem, StockedIngredient } from './shopping'
import type { IngredientSuggestion } from './shopping-item-autocomplete'

type ShoppingChecklistItemProps = {
  readonly isLast: boolean;
  readonly item: ShoppingItem;
  readonly onOpen: (item: ShoppingItem) => void;
  readonly units: UnitOption[];
  readonly onCheck?: (id: string, isChecked: boolean) => void;
}

type ShoppingListContentProps = {

  /** Where the items of each aisle are usually put away, by aisle code. */
  readonly aisleLocations: Map<Aisle, StockLocation>;

  /** Labels of the aisles, by code. */
  readonly aisles: AisleOption[];
  readonly isLoading: boolean;
  readonly items: ShoppingItem[];

  /** Where checked items can be put away. */
  readonly locations: LocationOption[];
  readonly onOpenItem: (item: ShoppingItem) => void;

  /** Ingredients of the planned meals that the stock already covers. */
  readonly stocked: StockedIngredient[];
  readonly units: UnitOption[];

  /** Last day of the planned meals the list covers. */
  readonly until: Temporal.PlainDate;
  readonly bottomInset?: number;
  readonly onAddIngredient?: (id: string) => void;

  /** Makes the period pressable, to choose its last day. */
  readonly onChangePeriod?: () => void;
  readonly onCheckItem?: (id: string, isChecked: boolean) => void;

  /** Offers « Créer « … » » for the typed text. */
  readonly onCreateIngredient?: (name: string) => void;

  /** Called instead of creating an ingredient or choosing where to put the items away, while offline. */
  readonly onOfflinePress?: () => void;
  readonly onOpenPlanning?: () => void;

  /** Moves the checked items to the stock. */
  readonly onPutAway?: (locations: { [id: string]: StockLocation; }) => void;

  readonly onQueryChange?: (query: string) => void;

  /** Puts a stocked ingredient back in the list. */
  readonly onUnstock?: (id: string) => void;

  /** Known ingredients matching the typed text. */
  readonly suggestions?: IngredientSuggestion[];
  readonly topInset?: number;
}

/** An item to check, whose long press opens its sheet. */
const ShoppingChecklistItem = ({ isLast, item, onCheck, onOpen, units }: ShoppingChecklistItemProps) => {
  const { i18n, t } = useLingui()

  return (
    <ChecklistItem
      caption={formatItemSource(i18n, item)}
      checked={item.checked}
      longPressAction={
        {
          label: t`Modifier`,
          onPress: () => {
            onOpen(item)
          },
        }
      }
      onChange={
        (checked) => {
          onCheck?.(item.id, checked)
        }
      }
      showDivider={item.checked || !isLast}
      testID={`item-${item.id}`}
      value={formatItemQuantity(i18n, item, units) || undefined}
    >
      {item.name}
    </ChecklistItem>
  )
}

/** The period, the field to add an item, the items to buy by aisle, those in the cart with their putting away, and the ingredients already in stock. */
const ShoppingListContent = ({
  aisleLocations,
  aisles,
  bottomInset,
  isLoading,
  items,
  locations,
  onAddIngredient,
  onChangePeriod,
  onCheckItem,
  onCreateIngredient,
  onOfflinePress,
  onOpenItem,
  onOpenPlanning,
  onPutAway,
  onQueryChange,
  onUnstock,
  stocked,
  suggestions,
  topInset,
  units,
  until,
}: ShoppingListContentProps) => {
  const { t } = useLingui()
  const [isPuttingAway, setIsPuttingAway] = useState(false)
  const toBuy = items.filter((item) => {
    return !item.checked
  })
  const inCart = items.filter((item) => {
    return item.checked
  })

  const lists = (
    <>
      {
        groupByAisle(aisles, toBuy).map(({ aisle, items: group, label }) => {
          return (
            <ContentSection key={aisle} title={label}>
              {
                group.map((item, index) => {
                  return (
                    <ShoppingChecklistItem
                      isLast={index === group.length - 1}
                      item={item}
                      key={item.id}
                      onCheck={onCheckItem}
                      onOpen={onOpenItem}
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
        inCart.length > 0 && (
          <Disclosure summary={String(inCart.length)} title={t`Dans le panier`} defaultExpanded>
            <View style={styles.cart}>
              <View>
                {
                  inCart.map((item, index) => {
                    return (
                      <ShoppingChecklistItem
                        isLast={index === inCart.length - 1}
                        item={item}
                        key={item.id}
                        onCheck={onCheckItem}
                        onOpen={onOpenItem}
                        units={units}
                      />
                    )
                  })
                }
              </View>
              {
                onPutAway !== undefined
                && (
                  <Button
                    onPress={
                      onOfflinePress ?? (() => {
                        setIsPuttingAway(true)
                      })
                    }
                    variant="secondary"
                  >
                    <Trans>
                      {'Ranger dans le stock'}
                    </Trans>
                  </Button>
                )
              }
            </View>
          </Disclosure>
        )
      }
      {
        stocked.length > 0 && (
          <Disclosure summary={formatStockSummary(stocked)} title={t`Déjà en stock`}>
            {
              stocked.map((ingredient, index) => {
                return (
                  <ListItem
                    key={ingredient.id}
                    leadingIcon="plus"
                    onPress={
                      onUnstock && (() => {
                        onUnstock(ingredient.id)
                      })
                    }
                    showDivider={index < stocked.length - 1}
                  >
                    {ingredient.name}
                  </ListItem>
                )
              })
            }
          </Disclosure>
        )
      }
    </>
  )

  return (
    <>
      <ShoppingPeriod onChangePeriod={onChangePeriod} until={until} />
      {
        !isLoading && items.length === 0 && (
          <EmptyState
            action={onOpenPlanning && { label: t`Ouvrir le planning`, onPress: onOpenPlanning }}
            icon="shoppingBasket"
            message={t`Les ingrédients des repas planifiés s’ajoutent ici automatiquement. Vous pouvez aussi ajouter des articles à la main.`}
            size="inline"
            title={t`Votre liste est vide`}
          />
        )
      }
      <ShoppingItemAutocomplete
        onAddIngredient={onAddIngredient}
        onCreateIngredient={onCreateIngredient && (onOfflinePress ?? onCreateIngredient)}
        onQueryChange={onQueryChange}
        suggestions={suggestions}
      />
      {isLoading ? <ShoppingListSkeleton /> : lists}
      <PutAwaySheet
        aisleLocations={aisleLocations}
        bottomInset={bottomInset}
        items={inCart}
        locations={locations}
        onDismiss={
          () => {
            setIsPuttingAway(false)
          }
        }
        onPutAway={
          (chosen) => {
            onPutAway?.(chosen)
          }
        }
        topInset={topInset}
        units={units}
        visible={isPuttingAway}
      />
    </>
  )
}

const styles = StyleSheet.create({
  cart: {
    paddingBottom: spacing['2'],
  },
})

export { ShoppingListContent }
export type { ShoppingListContentProps }

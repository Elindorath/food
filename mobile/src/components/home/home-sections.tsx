import { Button, ContentSection, ListItem, spacing } from '@food/design-system'
import { msg, ph, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { MealSlot } from '@/components/planning/meal-slot'
import { MEALS, mealsAt, toSlotRecipe } from '@/components/planning/planning'
import { RecipeTile } from '@/components/recipe/recipe-tile'
import { CookWithStock } from '@/components/stock/cook-with-stock'
import { formatShortDate, formatWeekday } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { Meal, PlannedMeal } from '@/components/planning/planning'
import type { RecipeSummary } from '@/components/recipe/recipe'

type ExpiringItem = {
  expiresOn: Temporal.PlainDate;
  id: string;
  name: string;
  quantity: string;
  unit?: string;
}

type HomeSectionsProps = {

  /** Day of the meals shown. */
  readonly today: Temporal.PlainDate;

  /** Stock items expiring within 3 days. */
  readonly expiringItems?: ExpiringItem[];

  /** Hides the recipe ideas, which need the network. */
  readonly isOffline?: boolean;

  /** Planned meals of any day: those of `today` are shown. Undefined hides the section. */
  readonly meals?: PlannedMeal[];
  readonly onAddMeal?: (meal: Meal) => void;
  readonly onCookWithStock?: () => void;
  readonly onMealActions?: (planned: PlannedMeal) => void;
  readonly onOpenItem?: (id: string) => void;
  readonly onOpenMeal?: (planned: PlannedMeal) => void;
  readonly onOpenPlanning?: () => void;
  readonly onOpenRecipe?: (id: string) => void;
  readonly onOpenShoppingList?: () => void;
  readonly recipeIdeas?: RecipeSummary[];
  readonly shoppingList?: { itemCount: number; until: Temporal.PlainDate; };
}

const TILE_WIDTH = 156

const formatItemCount = (i18n: I18n, count: number) => {
  return i18n._(msg`${plural(count, { one: '# article à acheter', other: '# articles à acheter' })}`)
}

/** The meals of the day, the items expiring soon, the shopping list and the recipe ideas, each when it has something to show. */
const HomeSections = ({
  expiringItems = [],
  isOffline = false,
  meals,
  onAddMeal,
  onCookWithStock,
  onMealActions,
  onOpenItem,
  onOpenMeal,
  onOpenPlanning,
  onOpenRecipe,
  onOpenShoppingList,
  recipeIdeas = [],
  shoppingList,
  today,
}: HomeSectionsProps) => {
  const { i18n, t } = useLingui()

  return (
    <>
      {
        meals !== undefined && (
          <ContentSection title={t`Aujourd’hui`}>
            {
              MEALS.map(({ key }) => {
                return (
                  <MealSlot
                    key={key}
                    meal={key}
                    meals={
                      mealsAt(meals, today, key).map((planned) => {
                        return {
                          id: planned.id,
                          onActions: onMealActions && (() => {
                            onMealActions(planned)
                          }),
                          onPress: onOpenMeal && (() => {
                            onOpenMeal(planned)
                          }),
                          recipe: toSlotRecipe(planned),
                        }
                      })
                    }
                    onAdd={
                      onAddMeal && (() => {
                        onAddMeal(key)
                      })
                    }
                  />
                )
              })
            }
            {
              onOpenPlanning !== undefined && (
                <View style={styles.planningLink}>
                  <Button onPress={onOpenPlanning} size="small" variant="ghost">
                    <Trans>
                      {'Voir le planning'}
                    </Trans>
                  </Button>
                </View>
              )
            }
          </ContentSection>
        )
      }
      {
        expiringItems.length > 0 && (
          <ContentSection title={t`À consommer bientôt`}>
            {
              expiringItems.map((item) => {
                return (
                  <ListItem
                    caption={t`À consommer avant le ${ph({ date: formatShortDate(i18n, item.expiresOn) })}`}
                    key={item.id}
                    onPress={
                      onOpenItem && (() => {
                        onOpenItem(item.id)
                      })
                    }
                    suffix={item.unit}
                    tone="warning"
                    trailingIcon="chevronRight"
                    value={item.quantity}
                    showCaptionIcon
                    showDivider
                  >
                    {item.name}
                  </ListItem>
                )
              })
            }
            {
              onCookWithStock !== undefined
              && <CookWithStock onPress={onCookWithStock} />
            }
          </ContentSection>
        )
      }
      {
        shoppingList !== undefined && shoppingList.itemCount > 0 && (
          <ContentSection title={t`Courses`}>
            <ListItem
              caption={t`Pour les repas jusqu’au ${ph({ day: formatWeekday(i18n, shoppingList.until) })}`}
              leadingIcon="shoppingBasket"
              onPress={onOpenShoppingList}
              trailingIcon="chevronRight"
            >
              {formatItemCount(i18n, shoppingList.itemCount)}
            </ListItem>
          </ContentSection>
        )
      }
      {
        !isOffline && recipeIdeas.length > 0 && (
          <ContentSection title={t`Idées de recettes`}>
            <ScrollView contentContainerStyle={styles.carousel} showsHorizontalScrollIndicator={false} horizontal>
              {
                recipeIdeas.map(({ id, ...recipe }) => {
                  return (
                    <View key={id} style={styles.tile}>
                      <RecipeTile
                        {...recipe}
                        onPress={
                          onOpenRecipe && (() => {
                            onOpenRecipe(id)
                          })
                        }
                      />
                    </View>
                  )
                })
              }
            </ScrollView>
          </ContentSection>
        )
      }
    </>
  )
}

const styles = StyleSheet.create({
  carousel: {
    gap: spacing['3'],
  },
  planningLink: {
    alignSelf: 'flex-start',
  },
  tile: {
    width: TILE_WIDTH,
  },
})

export { HomeSections, TILE_WIDTH }
export type { ExpiringItem, HomeSectionsProps }

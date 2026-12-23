import { ScreenLayout } from '@food/design-system'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { HomeContent } from '@/components/home/home-content'
import { HomeGreeting } from '@/components/home/home-greeting'
import { HomeOfflineBanner } from '@/components/home/home-offline-banner'
import { useMealSheet } from '@/components/home/use-meal-sheet'
import { PlanningOverlays } from '@/components/planning/planning-overlays'

import type { ExpiringItem } from '@/components/home/home-sections'
import type { Meal, PlannedMeal, PlannedMealChange } from '@/components/planning/planning'
import type { RecipeSummary } from '@/components/recipe/recipe'

type HomeScreenProps = {

  /** A change of a meal could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** Stock items expiring within 3 days. */
  readonly expiringItems?: ExpiringItem[];

  /** Signed in only. */
  readonly firstName?: string;

  /** No section could be loaded. */
  readonly hasError?: boolean;
  readonly initials?: string;

  /** Welcome panels instead of the sections. */
  readonly isFirstLaunch?: boolean;
  readonly isLoading?: boolean;

  /** Planned meals of any day: those of today are shown. Undefined hides the section. */
  readonly meals?: PlannedMeal[];

  /** Date and time the greeting, the date and the meals follow. */
  readonly now?: Temporal.PlainDateTime;

  /** Date of the shown data while offline: the meals are read-only. */
  readonly offlineSince?: Temporal.Instant;
  readonly onAddMeal?: (meal: Meal) => void;
  readonly onAddRecipe?: () => void;
  readonly onChangeMeal?: (id: string, change: PlannedMealChange) => void;
  readonly onCookWithStock?: () => void;
  readonly onDismissError?: () => void;

  /** Makes the Avatar open the account. */
  readonly onOpenAccount?: () => void;
  readonly onOpenInventory?: () => void;
  readonly onOpenItem?: (id: string) => void;
  readonly onOpenPlanning?: () => void;

  /** Opens a recipe idea, and a meal whose recipe was not deleted; otherwise a meal opens its sheet. */
  readonly onOpenRecipe?: (id: string) => void;
  readonly onOpenShoppingList?: () => void;

  /** Called at once; the Toast then offers onRestoreMeal for a few seconds. */
  readonly onRemoveMeal?: (id: string) => void;
  readonly onRestoreMeal?: (meal: PlannedMeal) => void;
  readonly onRetry?: () => void;
  readonly recipeIdeas?: RecipeSummary[];
  readonly shoppingList?: { itemCount: number; until: Temporal.PlainDate; };
  readonly testID?: string;
}

const HomeScreen = ({
  firstName,
  testID,
  changeError,
  expiringItems,
  hasError,
  initials,
  isFirstLaunch = false,
  isLoading = false,
  meals,
  now = Temporal.Now.plainDateTimeISO(),
  offlineSince,
  onAddMeal,
  onAddRecipe,
  onChangeMeal,
  onCookWithStock,
  onDismissError,
  onOpenAccount,
  onOpenInventory,
  onOpenItem,
  onOpenPlanning,
  onOpenRecipe,
  onOpenShoppingList,
  onRemoveMeal,
  onRestoreMeal,
  onRetry,
  recipeIdeas,
  shoppingList,
}: HomeScreenProps) => {
  const insets = useSafeAreaInsets()
  const mealSheet = useMealSheet()

  /** Read-only offline: the control stays visible and explains why it does nothing. */
  const openMealSheet = (planned: PlannedMeal) => {
    if (offlineSince === undefined) {
      mealSheet.open(planned)
    } else {
      mealSheet.setToast({ kind: 'offline' })
    }
  }

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} topInset={insets.top}>
        <HomeGreeting
          firstName={firstName}
          initials={initials}
          isFirstLaunch={isFirstLaunch}
          now={now}
          onOpenAccount={onOpenAccount}
        />
        {offlineSince !== undefined && <HomeOfflineBanner since={offlineSince} />}
        <HomeContent
          expiringItems={expiringItems}
          hasError={hasError}
          isFirstLaunch={isFirstLaunch}
          isLoading={isLoading}
          isOffline={offlineSince !== undefined}
          meals={meals}
          onAddMeal={onAddMeal}
          onAddRecipe={onAddRecipe}
          onCookWithStock={onCookWithStock}
          onMealActions={openMealSheet}
          onOpenInventory={onOpenInventory}
          onOpenItem={onOpenItem}
          onOpenMeal={
            (planned) => {
              if (onOpenRecipe === undefined || planned.archived === true) {
                openMealSheet(planned)
              } else {
                onOpenRecipe(planned.recipe.id)
              }
            }
          }
          onOpenPlanning={onOpenPlanning}
          onOpenRecipe={onOpenRecipe}
          onOpenShoppingList={onOpenShoppingList}
          onRetry={onRetry}
          recipeIdeas={recipeIdeas}
          shoppingList={shoppingList}
          today={now.toPlainDate()}
        />
      </ScreenLayout>
      <PlanningOverlays
        bottomInset={insets.bottom}
        isMealSheetVisible={mealSheet.visible}
        isSlotSheetVisible={false}
        meal={
          meals?.find(({ id }) => {
            return id === mealSheet.content?.id
          }) ?? mealSheet.content
        }
        onChangeMeal={onChangeMeal}
        onDismissMealSheet={mealSheet.close}
        onDismissSlotSheet={noop}
        onDismissToast={
          () => {
            if (changeError === undefined) {
              mealSheet.setToast(undefined)
            } else {
              onDismissError?.()
            }
          }
        }
        onOpenRecipe={onOpenRecipe}
        onRemoveMeal={
          (meal) => {
            mealSheet.close()
            onRemoveMeal?.(meal.id)
            mealSheet.setToast({ kind: 'removed', meal })
          }
        }
        onRestoreMeal={onRestoreMeal}
        toast={changeError === undefined ? mealSheet.toast : { kind: 'error', message: changeError }}
        topInset={insets.top}
      />
    </View>
  )
}

const noop = () => {
  // The home has no sheet to fill a slot.
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
})

export { HomeScreen }
export type { HomeScreenProps }

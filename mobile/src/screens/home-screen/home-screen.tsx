import { Banner, ScreenLayout } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { HomeGreeting } from '@/components/home/home-greeting'
import { HomeSections } from '@/components/home/home-sections'
import { HomeSkeleton } from '@/components/home/home-skeleton'
import { HomeWelcome } from '@/components/home/home-welcome'
import { formatDateTime } from '@/utils/formatters'

import type { ExpiringItem } from '@/components/home/home-sections'
import type { MealSlotRecipe } from '@/components/planning/meal-slot'
import type { Meal } from '@/components/planning/planning'
import type { RecipeSummary } from '@/components/recipe/recipe'

type HomeScreenProps = {

  /** Stock items expiring within 3 days. */
  readonly expiringItems?: ExpiringItem[];

  /** Signed in only. */
  readonly firstName?: string;
  readonly initials?: string;

  /** Welcome panels instead of the sections. */
  readonly isFirstLaunch?: boolean;
  readonly isLoading?: boolean;

  /** Date and time the greeting and date follow. */
  readonly now?: Temporal.PlainDateTime;

  /** Date of the shown data while offline. */
  readonly offlineSince?: Temporal.Instant;
  readonly onAddMeal?: (meal: Meal) => void;
  readonly onAddRecipe?: () => void;
  readonly onCookWithStock?: () => void;
  readonly onMealActions?: (meal: Meal) => void;

  /** Makes the Avatar open the account. */
  readonly onOpenAccount?: () => void;
  readonly onOpenInventory?: () => void;
  readonly onOpenItem?: (id: string) => void;
  readonly onOpenMeal?: (meal: Meal) => void;
  readonly onOpenPlanning?: () => void;
  readonly onOpenRecipe?: (id: string) => void;
  readonly onOpenShoppingList?: () => void;
  readonly recipeIdeas?: RecipeSummary[];
  readonly shoppingList?: { itemCount: number; until: Temporal.PlainDate; };
  readonly testID?: string;
  readonly today?: { [Key in Meal]?: MealSlotRecipe };
}

const HomeScreen = ({
  firstName,
  testID,
  expiringItems,
  initials,
  isFirstLaunch = false,
  isLoading = false,
  now = Temporal.Now.plainDateTimeISO(),
  offlineSince,
  onAddMeal,
  onAddRecipe,
  onCookWithStock,
  onMealActions,
  onOpenAccount,
  onOpenInventory,
  onOpenItem,
  onOpenMeal,
  onOpenPlanning,
  onOpenRecipe,
  onOpenShoppingList,
  recipeIdeas,
  shoppingList,
  today,
}: HomeScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()

  const renderContent = () => {
    if (isLoading) {
      return <HomeSkeleton />
    }

    if (isFirstLaunch) {
      return <HomeWelcome onAddRecipe={onAddRecipe} onOpenInventory={onOpenInventory} onOpenPlanning={onOpenPlanning} />
    }

    return (
      <HomeSections
        expiringItems={expiringItems}
        isOffline={offlineSince !== undefined}
        onAddMeal={onAddMeal}
        onCookWithStock={onCookWithStock}
        onMealActions={onMealActions}
        onOpenItem={onOpenItem}
        onOpenMeal={onOpenMeal}
        onOpenPlanning={onOpenPlanning}
        onOpenRecipe={onOpenRecipe}
        onOpenShoppingList={onOpenShoppingList}
        recipeIdeas={recipeIdeas}
        shoppingList={shoppingList}
        today={today}
      />
    )
  }

  return (
    <ScreenLayout bottomInset={insets.bottom} testID={testID} topInset={insets.top}>
      <HomeGreeting
        firstName={firstName}
        initials={initials}
        isFirstLaunch={isFirstLaunch}
        now={now}
        onOpenAccount={onOpenAccount}
      />
      {
        offlineSince !== undefined && (
          <Banner
            message={t`Le planning, le stock et vos recettes restent consultables ; les idées de recettes reviendront avec le réseau.`}
            title={t`Hors ligne · données du ${ph({ date: formatDateTime(i18n, offlineSince) })}`}
            variant="warning"
          />
        )
      }
      {renderContent()}
    </ScreenLayout>
  )
}

export { HomeScreen }
export type { HomeScreenProps }

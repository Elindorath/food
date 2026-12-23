import { Divider, spacing } from '@food/design-system'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeDetailControls } from '@/components/recipe/recipe-detail-controls'
import { HERO_HEIGHT, RecipeHero } from '@/components/recipe/recipe-hero'
import { RecipeIngredientsSection } from '@/components/recipe/recipe-ingredients-section'
import { RecipeIntro } from '@/components/recipe/recipe-intro'
import { RecipeReviewsSection } from '@/components/recipe/recipe-reviews-section'
import { RecipeStepsSection } from '@/components/recipe/recipe-steps-section'

import type { ScreenToast } from '@/components/floating-toast'
import type { Slot } from '@/components/planning/planning'
import type { FinishChoice, FinishedRecipe } from '@/components/recipe/finished-recipe'
import type { Ingredient } from '@/components/recipe/ingredient-list'
import type { RecipeDetailControlsProps } from '@/components/recipe/recipe-detail-controls'
import type { ShoppingAction } from '@/components/recipe/recipe-ingredients-section'
import type { RecipeReviewsSectionProps } from '@/components/recipe/recipe-reviews-section'
import type { Step } from '@/components/recipe/step-list'

type CookingProgress = {

  /** Positions of the checked ingredients. */
  ingredients: number[];

  /** Positions of the checked steps. */
  steps: number[];
}

type RecipeDetailScreenProps = {
  readonly ingredients: Ingredient[];
  readonly steps: Step[];
  readonly title: string;

  /** Names of the ingredients the food preferences avoid, pointed out by a Banner. */
  readonly avoidedIngredients?: string[];
  readonly cookingTime?: number;
  readonly description?: string;

  /** From 1 (très facile) to 5 (expert). */
  readonly difficulty?: number;
  readonly dishType?: string;

  /** What « Recette terminée » shows; it is open while there is one. */
  readonly finished?: FinishedRecipe;

  readonly imageUrl?: string;

  /** « Terminer » waits, e.g. while the stock is read. */
  readonly isFinishing?: boolean;

  /** The servings are those of the cooking session in progress, which keeps them. */
  readonly isServingsLocked?: boolean;

  /** Ingredients the stock lacks and the shopping list does not hold. */
  readonly missingCount?: number;

  /** Cooking turns ingredients and steps into checklists, and keeps the screen awake. */
  readonly mode?: 'consultation' | 'cooking';

  readonly onBack?: () => void;

  /** « Valider » of « Recette terminée » calls it with the review once changed and the checked ingredients, « Ignorer » with neither. */
  readonly onComplete?: (choice: FinishChoice) => void;

  /** Called once the deletion is confirmed. */
  readonly onDelete?: () => void;

  readonly onDismissToast?: () => void;
  readonly onEdit?: () => void;

  /** Leaves cooking; asks first when steps are checked. */
  readonly onExitCooking?: () => void;

  readonly onFinish?: () => void;

  /** Closes « Recette terminée » without finishing. */
  readonly onFinishDismiss?: () => void;

  /** Called once the photo shows. */
  readonly onPhotoLoad?: () => void;

  /** Called on scroll, with whether the photo is still behind the status bar. */
  readonly onPhotoScroll?: (isBehindStatusBar: boolean) => void;

  /** Called once a day, a meal and the servings are chosen in « Ajouter au planning ». */
  readonly onPlan?: (slot: Slot, servings: number) => void;

  readonly onProgressChange?: (progress: CookingProgress) => void;

  /** « Recommencer », once confirmed: the progress is dropped. */
  readonly onRestart?: () => void;

  /** Rates the recipe, changes the review or, with no value, removes it. */
  readonly onReview?: RecipeReviewsSectionProps['onReview'];

  /** Sets the servings the quantities are for. */
  readonly onServingsChange?: (servings: number) => void;

  /** Starts cooking, or resumes it. */
  readonly onStartCooking?: () => void;

  /** The next meal of the recipe: the footer says when and offers « Replanifier ». */
  readonly plannedMeal?: NonNullable<RecipeDetailControlsProps['plannedMeal']>;

  readonly preparationTime?: number;

  /** Kept between sessions: consultation offers to resume once steps are checked. */
  readonly progress?: CookingProgress;

  readonly rating?: number;

  /** « Avis », in consultation, once loaded. */
  readonly reviews?: RecipeReviewsSectionProps['reviews'];
  readonly servings?: number;

  /** Below the ingredients, in consultation. */
  readonly shoppingAction?: ShoppingAction;
  readonly testID?: string;

  readonly toast?: ScreenToast;
}

const NO_PROGRESS: CookingProgress = { ingredients: [], steps: [] }

const RecipeDetailScreen = ({
  testID,
  avoidedIngredients = [],
  cookingTime = 0,
  description,
  difficulty,
  dishType,
  finished,
  imageUrl,
  ingredients,
  isFinishing,
  isServingsLocked = false,
  missingCount,
  mode = 'consultation',
  onBack,
  onComplete,
  onDelete,
  onDismissToast,
  onEdit,
  onExitCooking,
  onFinish,
  onFinishDismiss,
  onPhotoLoad,
  onPhotoScroll,
  onPlan,
  onProgressChange,
  onRestart,
  onReview,
  onServingsChange,
  onStartCooking,
  plannedMeal,
  preparationTime = 0,
  progress = NO_PROGRESS,
  rating,
  reviews,
  servings,
  shoppingAction,
  steps,
  title,
  toast,
}: RecipeDetailScreenProps) => {
  const insets = useSafeAreaInsets()
  const isCooking = mode === 'cooking'

  return (
    <View style={styles.screen} testID={testID}>
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={
          ({ nativeEvent }) => {
            onPhotoScroll?.(nativeEvent.contentOffset.y < HERO_HEIGHT)
          }
        }
        showsVerticalScrollIndicator={false}
      >
        <RecipeHero
          dishType={dishType}
          imageUrl={imageUrl}
          onPhotoLoad={onPhotoLoad}
          rating={rating}
          title={title}
          topInset={insets.top}
        />
        <RecipeIntro
          avoidedIngredients={avoidedIngredients}
          cookingTime={cookingTime}
          description={description}
          difficulty={difficulty}
          preparationTime={preparationTime}
          servings={servings}
          title={title}
        />
        <SectionDivider />
        <RecipeIngredientsSection
          checked={progress.ingredients}
          ingredients={ingredients}
          isCooking={isCooking}
          missingCount={missingCount}
          onToggle={
            (index) => {
              onProgressChange?.({ ...progress, ingredients: toggle(progress.ingredients, index) })
            }
          }
          servings={servings === undefined ? undefined : { disabled: isServingsLocked, onChange: onServingsChange, value: servings }}
          shoppingAction={shoppingAction}
        />
        <SectionDivider />
        <RecipeStepsSection
          checked={progress.steps}
          isCooking={isCooking}
          onToggle={
            (index) => {
              onProgressChange?.({ ...progress, steps: toggle(progress.steps, index) })
            }
          }
          steps={steps}
        />
        {
          !isCooking && reviews !== undefined && onReview !== undefined && (
            <>
              <SectionDivider />
              <RecipeReviewsSection bottomInset={insets.bottom} onReview={onReview} reviews={reviews} topInset={insets.top} />
            </>
          )
        }
      </ScrollView>
      <RecipeDetailControls
        bottomInset={insets.bottom}
        checkedStepCount={progress.steps.length}
        finished={finished}
        isCooking={isCooking}
        isFinishing={isFinishing}
        onBack={onBack}
        onComplete={onComplete}
        onDelete={onDelete}
        onDismissToast={onDismissToast}
        onEdit={onEdit}
        onExitCooking={onExitCooking}
        onFinish={onFinish}
        onFinishDismiss={onFinishDismiss}
        onPlan={onPlan}
        onRestart={onRestart}
        onStartCooking={onStartCooking}
        plannedMeal={plannedMeal}
        servings={servings}
        stepCount={steps.length}
        toast={toast}
        topInset={insets.top}
      />
    </View>
  )
}

const SectionDivider = () => {
  return (
    <View style={styles.divider}>
      <Divider />
    </View>
  )
}

const toggle = (positions: number[], index: number) => {
  return positions.includes(index)
    ? positions.filter((position) => {
        return position !== index
      })
    : [...positions, index]
}

const styles = StyleSheet.create((theme) => {
  return {
    content: {
      paddingBottom: spacing['4'],
    },
    divider: {
      paddingVertical: spacing['4'],
    },
    screen: {
      backgroundColor: theme.colors.background.default,
      flex: 1,
    },
  }
})

export { RecipeDetailScreen }
export type { CookingProgress, RecipeDetailScreenProps }

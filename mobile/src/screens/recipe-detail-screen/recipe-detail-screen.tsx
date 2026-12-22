import { Divider, spacing } from '@food/design-system'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { KeepAwake } from '@/components/keep-awake'
import { RecipeDetailControls } from '@/components/recipe/recipe-detail-controls'
import { RecipeHero } from '@/components/recipe/recipe-hero'
import { RecipeIngredientsSection } from '@/components/recipe/recipe-ingredients-section'
import { RecipeIntro } from '@/components/recipe/recipe-intro'
import { RecipeStepsSection } from '@/components/recipe/recipe-steps-section'

import type { ScreenToast } from '@/components/floating-toast'
import type { Slot } from '@/components/planning/planning'
import type { UsedIngredient } from '@/components/recipe/finished-recipe'
import type { Ingredient } from '@/components/recipe/ingredient-list'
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
  readonly cookingTime?: number;
  readonly description?: string;

  /** From 1 (très facile) to 5 (expert). */
  readonly difficulty?: number;
  readonly dishType?: string;
  readonly imageUrl?: string;

  /** « Terminer » waits, e.g. while the stock is read. */
  readonly isFinishing?: boolean;

  /** Cooking turns ingredients and steps into checklists and keeps the screen awake. */
  readonly mode?: 'consultation' | 'cooking';
  readonly onBack?: () => void;

  /** Called once the deletion is confirmed. */
  readonly onDelete?: () => void;
  readonly onDismissToast?: () => void;
  readonly onEdit?: () => void;

  /** Leaves cooking; asks first when steps are checked. */
  readonly onExitCooking?: () => void;
  readonly onFinish?: () => void;

  /** Closes « Recette terminée » without finishing. */
  readonly onFinishDismiss?: () => void;

  /** Called once a day, a meal and the servings are chosen in « Ajouter au planning ». */
  readonly onPlan?: (slot: Slot, servings: number) => void;
  readonly onProgressChange?: (progress: CookingProgress) => void;

  /** « Recommencer », once confirmed: the progress is dropped. */
  readonly onRestart?: () => void;

  /** Starts cooking, or resumes it. */
  readonly onStartCooking?: () => void;

  /** « Valider » of « Recette terminée » calls it with the checked ingredients, « Ignorer » with none. */
  readonly onUpdateStock?: (ingredients: UsedIngredient[]) => void;
  readonly preparationTime?: number;

  /** Kept between sessions: consultation offers to resume once steps are checked. */
  readonly progress?: CookingProgress;
  readonly rating?: number;
  readonly servings?: number;
  readonly testID?: string;
  readonly toast?: ScreenToast;

  /** The ingredients « Recette terminée » shows; it is open while there are some. */
  readonly usedIngredients?: UsedIngredient[];
}

const NO_PROGRESS: CookingProgress = { ingredients: [], steps: [] }

const RecipeDetailScreen = ({
  testID,
  cookingTime = 0,
  description,
  difficulty,
  dishType,
  imageUrl,
  ingredients,
  isFinishing,
  mode = 'consultation',
  onBack,
  onDelete,
  onDismissToast,
  onEdit,
  onExitCooking,
  onFinish,
  onFinishDismiss,
  onPlan,
  onProgressChange,
  onRestart,
  onStartCooking,
  onUpdateStock,
  preparationTime = 0,
  progress = NO_PROGRESS,
  rating,
  servings,
  steps,
  title,
  toast,
  usedIngredients,
}: RecipeDetailScreenProps) => {
  const insets = useSafeAreaInsets()
  const isCooking = mode === 'cooking'

  return (
    <View style={styles.screen} testID={testID}>
      {isCooking && <KeepAwake />}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <RecipeHero
          dishType={dishType}
          imageUrl={imageUrl}
          rating={rating}
          title={title}
          topInset={insets.top}
        />
        <RecipeIntro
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
          onToggle={
            (index) => {
              onProgressChange?.({ ...progress, ingredients: toggle(progress.ingredients, index) })
            }
          }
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
      </ScrollView>
      <RecipeDetailControls
        bottomInset={insets.bottom}
        checkedStepCount={progress.steps.length}
        isCooking={isCooking}
        isFinishing={isFinishing}
        onBack={onBack}
        onDelete={onDelete}
        onDismissToast={onDismissToast}
        onEdit={onEdit}
        onExitCooking={onExitCooking}
        onFinish={onFinish}
        onFinishDismiss={onFinishDismiss}
        onPlan={onPlan}
        onRestart={onRestart}
        onStartCooking={onStartCooking}
        onUpdateStock={onUpdateStock}
        servings={servings}
        stepCount={steps.length}
        toast={toast}
        topInset={insets.top}
        usedIngredients={usedIngredients}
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

import { spacing, StatGroup, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatDifficulty, formatTime } from '@/utils/formatters'

import { AvoidedIngredientsBanner } from './avoided-ingredients-banner'

import type { StatProps } from '@food/design-system'

export type RecipeIntroProps = {
  readonly cookingTime: number;
  readonly preparationTime: number;
  readonly title: string;

  /** Names of the ingredients the food preferences avoid, pointed out by a Banner under the description. */
  readonly avoidedIngredients?: string[];

  readonly description?: string;

  /** From 1 (très facile) to 5 (expert). */
  readonly difficulty?: number;

  readonly servings?: number;
}

/** The title and description of a recipe, with its total time, difficulty and servings. */
export const RecipeIntro = ({ avoidedIngredients = [], cookingTime, description, difficulty, preparationTime, servings, title }: RecipeIntroProps) => {
  const { i18n, t } = useLingui()
  const totalTime = preparationTime + cookingTime
  const difficultyLabel = difficulty === undefined ? undefined : formatDifficulty(i18n, difficulty)
  const stats: Array<StatProps | undefined> = [
    totalTime > 0 ? { icon: 'timer', label: t`Temps total`, value: formatTime(i18n, totalTime) } : undefined,
    difficultyLabel === undefined ? undefined : { icon: 'chefHat', label: t`Difficulté`, value: difficultyLabel },
    servings === undefined ? undefined : { icon: 'users', label: t`Portions`, value: String(servings) },
  ]
  const shownStats = stats.filter((stat) => {
    return stat !== undefined
  })

  return (
    <View style={styles.intro}>
      <Text accessibilityRole="header" variant="h2">
        {title}
      </Text>
      {
        description !== undefined && (
          <Text>
            {description}
          </Text>
        )
      }
      <AvoidedIngredientsBanner names={avoidedIngredients} />
      {
        shownStats.length > 0 && (
          <View style={styles.stats}>
            <StatGroup stats={shownStats} />
          </View>
        )
      }
    </View>
  )
}

const styles = StyleSheet.create({
  intro: {
    gap: spacing['2'],
    padding: spacing['4'],
  },
  stats: {
    paddingTop: spacing['2'],
  },
})

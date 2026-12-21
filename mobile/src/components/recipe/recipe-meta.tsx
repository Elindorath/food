import { Icon, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatDifficulty, formatRating, formatTime } from '@/utils/formatters'

import type { IconProps } from '@food/design-system'

import type { RecipeSummary } from './recipe'

export type RecipeMetaProps = Pick<RecipeSummary, 'cookingTime' | 'difficulty' | 'preparationTime' | 'rating'>

type MetaItemProps = Pick<IconProps, 'color' | 'filled'> & {
  readonly icon: IconProps['name'];
  readonly label: string;
}

/** Total time · difficulty · rating, each shown when known. */
export const RecipeMeta = ({ cookingTime = 0, difficulty, preparationTime = 0, rating }: RecipeMetaProps) => {
  const { i18n } = useLingui()

  const { theme } = useUnistyles()
  const totalTime = preparationTime + cookingTime
  const difficultyLabel = difficulty === undefined ? undefined : formatDifficulty(i18n, difficulty)

  if (totalTime === 0 && difficultyLabel === undefined && rating === undefined) {
    return null
  }

  return (
    <View style={styles.meta}>
      {totalTime > 0 && <MetaItem color={theme.colors.icon.secondary} icon="timer" label={formatTime(i18n, totalTime)} />}
      {
        difficultyLabel !== undefined
        && <MetaItem color={theme.colors.icon.secondary} icon="chefHat" label={difficultyLabel} />
      }
      {
        rating !== undefined
        && <MetaItem color={theme.colors.icon.warning} icon="star" label={formatRating(i18n, rating)} filled />
      }
    </View>
  )
}

const MetaItem = ({ color, filled, icon, label }: MetaItemProps) => {
  return (
    <View style={styles.item}>
      <Icon color={color} filled={filled} name={icon} size="small" />
      <Text textColor="secondary" variant="caption">
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  item: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['1'],
  },
  meta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
  },
})

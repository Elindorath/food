import { Icon, Image, OverlayBadge, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { formatRating } from '@/utils/formatters'

const HERO_HEIGHT = 300

export type RecipeHeroProps = {
  readonly title: string;
  readonly categories?: string[];
  readonly imageUrl?: string;
  readonly rating?: number;

  /** The photo extends under the status bar. */
  readonly topInset?: number;
}

/** Edge-to-edge recipe photo with its categories and rating, or a placeholder without photo. */
export const RecipeHero = ({ categories = [], imageUrl, rating, title, topInset = 0 }: RecipeHeroProps) => {
  const { i18n } = useLingui()

  const { theme } = useUnistyles()

  return (
    <View style={styles.hero(topInset)}>
      {/* Light status bar over the photo, dark over the placeholder. */}
      <StatusBar style={imageUrl === undefined ? 'dark' : 'light'} />
      {
        imageUrl === undefined
          ? <Icon color={theme.colors.icon.default} name="imageOff" />
          // eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders
          : <Image accessibilityLabel={title} rounded={false} source={{ uri: imageUrl }} style={styles.photo} />
      }
      {
        (categories.length > 0 || rating !== undefined) && (
          <View style={styles.badges}>
            <View style={styles.categories}>
              {
                categories.map((category) => {
                  return (
                    <OverlayBadge key={category}>
                      {category}
                    </OverlayBadge>
                  )
                })
              }
            </View>
            {
              rating !== undefined && (
                <OverlayBadge icon="star" iconColor={theme.colors.icon.warning} iconFilled>
                  {formatRating(i18n, rating)}
                </OverlayBadge>
              )
            }
          </View>
        )
      }
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    badges: {
      alignItems: 'flex-end',
      bottom: spacing['4'],
      flexDirection: 'row',
      gap: spacing['2'],
      justifyContent: 'space-between',
      left: spacing['4'],
      position: 'absolute',
      right: spacing['4'],
    },
    categories: {
      flexDirection: 'row',
      flexShrink: 1,
      flexWrap: 'wrap',
      gap: spacing['2'],
    },
    photo: {
      height: '100%',
    },
    hero: (topInset: number) => {
      return {
        alignItems: 'center',
        backgroundColor: theme.colors.background.defaultStrong,
        height: HERO_HEIGHT + topInset,
        justifyContent: 'center',
        overflow: 'hidden',
      }
    },
  }
})

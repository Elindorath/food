import { Button, ContentSection, Rating, spacing, Text } from '@food/design-system'
import { msg, plural } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatRating } from '@/utils/formatters'

import { ReviewSheet } from './review-sheet'

import type { I18n } from '@lingui/core'

import type { RecipeReviews, ReviewChange } from './reviews'

export type RecipeReviewsSectionProps = {
  readonly onReview: (change: ReviewChange) => void;
  readonly reviews: RecipeReviews;
  readonly bottomInset?: number;
  readonly topInset?: number;
}

/**
 * « Avis »: the average of every user, then the review of the user. Without one, a tap on a star rates the recipe; with
 * one, « Modifier mon avis » opens « Votre avis ».
 */
export const RecipeReviewsSection = ({ bottomInset, onReview, reviews, topInset }: RecipeReviewsSectionProps) => {
  const { i18n, t } = useLingui()
  const [isEditing, setIsEditing] = useState(false)
  const { average, count, remark, value } = reviews
  const yourRating = t`Votre note`

  return (
    <ContentSection title={t`Avis`} titleLevel="h4" inset>
      <View style={styles.content}>
        {
          average === undefined
            ? (
                <Text textColor="secondary" variant="bodySmall">
                  <Trans>
                    {'Pas encore de note'}
                  </Trans>
                </Text>
              )
            : <Rating label={formatAverage(i18n, average, count)} size="small" value={average} />
        }
        {
          value === undefined
            ? (
                <View style={styles.mine}>
                  <Text variant="bodyStrong">
                    {yourRating}
                  </Text>
                  <Rating
                    accessibilityLabel={yourRating}
                    onChange={
                      (rating) => {
                        onReview({ value: rating })
                      }
                    }
                    size="large"
                    value={0}
                  />
                  <Text textColor="secondary" variant="bodySmall">
                    <Trans>
                      {'Touchez une étoile pour noter. Vous pourrez ajouter une remarque.'}
                    </Trans>
                  </Text>
                </View>
              )
            : (
                <View style={styles.mine}>
                  <View style={styles.head}>
                    <Text variant="bodyStrong">
                      {yourRating}
                    </Text>
                    <Rating value={value} />
                  </View>
                  {
                    remark !== undefined && (
                      <Text textColor="secondary" variant="bodySmall">
                        {`« ${remark} »`}
                      </Text>
                    )
                  }
                  <View style={styles.edit}>
                    <Button
                      onPress={
                        () => {
                          setIsEditing(true)
                        }
                      }
                      size="small"
                      variant="ghost"
                    >
                      <Trans>
                        {'Modifier mon avis'}
                      </Trans>
                    </Button>
                  </View>
                </View>
              )
        }
      </View>
      {
        value !== undefined && (
          <ReviewSheet
            bottomInset={bottomInset}
            onDismiss={
              () => {
                setIsEditing(false)
              }
            }
            onReview={onReview}
            remark={remark}
            topInset={topInset}
            value={value}
            visible={isEditing}
          />
        )
      }
    </ContentSection>
  )
}

/** @returns e.g. « 4,8 · 126 notes » */
const formatAverage = (i18n: I18n, average: number, count: number) => {
  return i18n._(msg`${formatRating(i18n, average)} · ${plural(count, { one: '# note', other: '# notes' })}`)
}

const styles = StyleSheet.create({
  content: {
    gap: spacing['4'],
  },
  edit: {
    alignSelf: 'flex-start',
  },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['2'],
  },
  mine: {
    gap: spacing['1'],
  },
})

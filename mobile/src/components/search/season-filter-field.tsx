import { spacing, Tag, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { seasonMatchOptions, seasonPeriodOptions } from './season-filter'

import type { SeasonFilter } from './season-filter'

type SeasonFilterFieldProps = {
  readonly onChange: (season: SeasonFilter | undefined) => void;
  readonly value: SeasonFilter | undefined;
}

/** The season filter: none, « De saison » or « Rien hors saison », then its period, the current month at first. */
export const SeasonFilterField = ({ onChange, value }: SeasonFilterFieldProps) => {
  const { i18n, t } = useLingui()

  return (
    <>
      <View style={styles.tags}>
        <Tag
          onPress={
            () => {
              onChange(undefined)
            }
          }
          selected={value === undefined}
        >
          {t`Toutes saisons`}
        </Tag>
        {
          seasonMatchOptions(i18n).map((match) => {
            return (
              <Tag
                key={match.value}
                onPress={
                  () => {
                    onChange({ match: match.value, period: value?.period ?? 'now' })
                  }
                }
                selected={match.value === value?.match}
              >
                {match.label}
              </Tag>
            )
          })
        }
      </View>
      {
        value !== undefined && (
          <>
            <Text textColor="secondary" variant="bodySmall">
              {
                value.match === 'inSeason'
                  ? t`Au moins un ingrédient de saison, et aucun hors saison.`
                  : t`Aucun ingrédient hors saison. Les recettes sans ingrédient saisonnier sont gardées.`
              }
            </Text>
            <Text variant="label">
              <Trans>
                {'Période'}
              </Trans>
            </Text>
            <View style={styles.tags}>
              {
                seasonPeriodOptions(i18n).map((period) => {
                  return (
                    <Tag
                      key={period.value}
                      onPress={
                        () => {
                          onChange({ ...value, period: period.value })
                        }
                      }
                      selected={period.value === value.period}
                    >
                      {period.label}
                    </Tag>
                  )
                })
              }
            </View>
          </>
        )
      }
    </>
  )
}

const styles = StyleSheet.create({
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing['2'],
  },
})

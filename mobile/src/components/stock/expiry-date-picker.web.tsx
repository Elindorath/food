import { ListItem } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'

import { formatLongDate } from '@/utils/formatters'

import { upcomingDays } from './stock'

import type { ExpiryDatePickerProps } from './expiry-date-picker'

const DATE_CHOICES = 30

/** The system calendar has no web version: « Sans date » and the next 30 days. */
export const ExpiryDatePicker = ({ onChange, today, value }: ExpiryDatePickerProps) => {
  const { i18n, t } = useLingui()

  return (
    <View>
      <ListItem
        onPress={
          () => {
            onChange(undefined)
          }
        }
        trailingIcon={value === undefined ? 'check' : undefined}
        showDivider
      >
        {t`Sans date`}
      </ListItem>
      {
        upcomingDays(today, DATE_CHOICES).map((day, index) => {
          return (
            <ListItem
              key={day.toString()}
              onPress={
                () => {
                  onChange(day)
                }
              }
              showDivider={index < DATE_CHOICES - 1}
              trailingIcon={(value !== undefined && day.equals(value)) ? 'check' : undefined}
            >
              {formatLongDate(i18n, day)}
            </ListItem>
          )
        })
      }
    </View>
  )
}

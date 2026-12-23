import DateTimePicker from '@expo/ui/community/datetime-picker'
import { ListItem, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { fromSystemDate, toSystemDate } from '@/utils/system-dates'

export type ExpiryDatePickerProps = {

  /** `undefined` for « Sans date ». */
  readonly onChange: (date: Temporal.PlainDate | undefined) => void;

  /** Earliest day that can be chosen. */
  readonly today: Temporal.PlainDate;
  readonly value?: Temporal.PlainDate;
}

/** « Sans date » above the system calendar, inline on iOS and Android. */
export const ExpiryDatePicker = ({ onChange, today, value }: ExpiryDatePickerProps) => {
  const { rt, theme } = useUnistyles()
  const { i18n, t } = useLingui()

  return (
    <View style={styles.container}>
      <ListItem
        onPress={
          () => {
            onChange(undefined)
          }
        }
        trailingIcon={value === undefined ? 'check' : undefined}
      >
        {t`Sans date`}
      </ListItem>
      <DateTimePicker
        accentColor={theme.colors.icon.active}
        display="inline"
        // Without a region: iOS ignores an identifier it does not list, such as « fr-FR » or « fr_US ».
        locale={i18n.locale}
        minimumDate={toSystemDate(today)}
        onValueChange={
          (_event, date) => {
            onChange(fromSystemDate(date))
          }
        }
        presentation="inline"
        themeVariant={rt.themeName}
        value={toSystemDate(value ?? today)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['2'],
  },
})

import { BottomSheet, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatDays, formatHour } from '@/utils/formatters'

import type { Reminder } from '@/account/settings'

export type ReminderPromptProps = {
  readonly onDismiss: () => void;
  readonly reminder: Reminder;
  readonly visible: boolean;
  readonly bottomInset?: number;

  /** Called from « Activer les rappels », before the system request. */
  readonly onEnable?: () => void;
  readonly onPostpone?: () => void;
  readonly topInset?: number;
}

/** Offers the reminders of the items about to expire. */
export const ReminderPrompt = ({ bottomInset, onDismiss, onEnable, onPostpone, reminder, topInset, visible }: ReminderPromptProps) => {
  const { i18n, t } = useLingui()
  const reminderDelay = formatDays(i18n, reminder.daysBefore)
  const reminderTime = formatHour(i18n, reminder.hour)

  return (
    <BottomSheet
      actions={
        [
          {
            label: t`Plus tard`,
            onPress: () => {
              onDismiss()
              onPostpone?.()
            },
          },
          {
            label: t`Activer les rappels`,
            onPress: () => {
              onDismiss()
              onEnable?.()
            },
          },
        ]
      }
      bottomInset={bottomInset}
      onDismiss={onDismiss}
      showClose={false}
      title={t`Recevoir un rappel ?`}
      topInset={topInset}
      visible={visible}
    >
      <View style={styles.reminders}>
        <Text>
          <Trans>
            {'Food peut vous prévenir '}
            {reminderDelay}
            {' avant qu’un article arrive à sa date « À consommer avant », avec des recettes pour l’utiliser.'}
          </Trans>
        </Text>
        <Text textColor="secondary" variant="bodySmall">
          <Trans>
            {'Un résumé par jour, à '}
            {reminderTime}
            {'. Vous pourrez le désactiver dans les réglages.'}
          </Trans>
        </Text>
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  reminders: {
    gap: spacing['3'],
  },
})

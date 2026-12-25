import { Banner, ContentSection, ListItem, ScreenLayout, Select } from '@food/design-system'
import { msg, plural, select } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { OptionSheet } from '@/components/option-sheet'
import { useSheetInsets } from '@/hooks/use-sheet-insets'
import { device } from '@/utils/device'
import { formatHour } from '@/utils/formatters'

import type { I18n } from '@lingui/core'

import type { Reminder } from '@/account/settings'

export type RemindersScreenProps = {
  readonly onChange: (value: Reminder) => void;
  readonly value: Reminder;

  /** Notifications refused in the system settings. */
  readonly notificationsDenied?: boolean;
  readonly onBack?: () => void;
  readonly onOpenSystemSettings?: () => void;
  readonly testID?: string;
}

const FIRST_HOUR = 7
const HOURS = Array.from({ length: 15 }, (_, index) => {
  return index + FIRST_HOUR
})
// eslint-disable-next-line @typescript-eslint/no-magic-numbers -- The delays offered, in days
const DELAYS = [1, 2, 3, 5, 7]

type Sheet = 'delay' | 'hour'

export const RemindersScreen = ({
  testID,
  notificationsDenied = false,
  onBack,
  onChange,
  onOpenSystemSettings,
  value,
}: RemindersScreenProps) => {
  const insets = useSafeAreaInsets()
  const sheetInsets = useSheetInsets()
  const { i18n, t } = useLingui()
  const [openSheet, setOpenSheet] = useState<Sheet>()

  const hourOptions = HOURS.map((hour) => {
    return { label: formatHour(i18n, hour), value: String(hour) }
  })
  const delayOptions = DELAYS.map((days) => {
    return { label: formatDelay(i18n, days), value: String(days) }
  })

  const isEnabled = value.enabled && !notificationsDenied

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }], title: t`Rappels` }}
      testID={testID}
      topInset={insets.top}
    >
      {
        notificationsDenied && (
          <Banner
            action={
              onOpenSystemSettings && {
                label: t`${select(device, { android: 'Ouvrir les paramètres', other: 'Ouvrir les réglages' })}`,
                onPress: onOpenSystemSettings,
              }
            }
            message={
              t`${select(device, {
                android: 'Autorisez les notifications de Food dans les paramètres de l’appareil pour recevoir les rappels.',
                ipad: 'Autorisez les notifications de Food dans les réglages de l’iPad pour recevoir les rappels.',
                iphone: 'Autorisez les notifications de Food dans les réglages de l’iPhone pour recevoir les rappels.',
                other: 'Autorisez les notifications de Food dans les réglages de l’appareil pour recevoir les rappels.',
              })}`
            }
            title={t`Notifications désactivées`}
            variant="warning"
          />
        )
      }
      <ContentSection title={t`Péremption`}>
        <ListItem
          caption={t`Un résumé par jour des articles qui arrivent à leur date.`}
          toggle={
            {
              disabled: notificationsDenied,
              value: isEnabled,
              onValueChange: (enabled) => {
                onChange({ ...value, enabled })
              },
            }
          }
        >
          {t`Rappel de péremption`}
        </ListItem>
        <Select
          disabled={!isEnabled}
          label={t`Heure`}
          onPress={
            () => {
              setOpenSheet('hour')
            }
          }
          open={openSheet === 'hour'}
          value={formatHour(i18n, value.hour)}
        />
        <Select
          disabled={!isEnabled}
          label={t`Délai`}
          onPress={
            () => {
              setOpenSheet('delay')
            }
          }
          open={openSheet === 'delay'}
          value={formatDelay(i18n, value.daysBefore)}
        />
      </ContentSection>
      <OptionSheet
        bottomInset={sheetInsets.bottom}
        onDismiss={
          () => {
            setOpenSheet(undefined)
          }
        }
        onSelect={
          (hour) => {
            onChange({ ...value, hour: Number(hour) })
            setOpenSheet(undefined)
          }
        }
        options={hourOptions}
        selected={String(value.hour)}
        title={t`Heure`}
        topInset={sheetInsets.top}
        visible={openSheet === 'hour'}
      />
      <OptionSheet
        bottomInset={sheetInsets.bottom}
        onDismiss={
          () => {
            setOpenSheet(undefined)
          }
        }
        onSelect={
          (days) => {
            onChange({ ...value, daysBefore: Number(days) })
            setOpenSheet(undefined)
          }
        }
        options={delayOptions}
        selected={String(value.daysBefore)}
        title={t`Délai`}
        topInset={sheetInsets.top}
        visible={openSheet === 'delay'}
      />
    </ScreenLayout>
  )
}

const formatDelay = (i18n: I18n, days: number) => {
  return i18n._(msg`${plural(days, { one: '# jour avant la date', other: '# jours avant la date' })}`)
}

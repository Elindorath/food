import { Avatar, opacity, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { formatLongDate } from '@/utils/formatters'

export type HomeGreetingProps = {

  /** Date and time the greeting and date follow. */
  readonly now: Temporal.PlainDateTime;

  /** Signed in only. */
  readonly firstName?: string;
  readonly initials?: string;

  /** Welcomes instead of greeting. */
  readonly isFirstLaunch?: boolean;

  /** Makes the Avatar open the account. */
  readonly onOpenAccount?: () => void;
}

const EVENING_HOUR = 18

/** The greeting by the time of day and the first name, the date, and the Avatar. */
export const HomeGreeting = ({ firstName, initials, isFirstLaunch = false, now, onOpenAccount }: HomeGreetingProps) => {
  const { i18n, t } = useLingui()

  const greet = () => {
    if (isFirstLaunch) {
      return t`Bienvenue`
    }

    const isEvening = now.hour >= EVENING_HOUR

    if (firstName === undefined || firstName === '') {
      return isEvening ? t`Bonsoir` : t`Bonjour`
    }

    return isEvening ? t`Bonsoir ${firstName}` : t`Bonjour ${firstName}`
  }

  return (
    <View style={styles.greeting}>
      <View style={styles.greetingText}>
        <Text accessibilityRole="header" variant="h2">
          {greet()}
        </Text>
        <Text textColor="secondary" variant="bodySmall">
          {formatLongDate(i18n, now.toPlainDate())}
        </Text>
      </View>
      {
        onOpenAccount === undefined
          ? <Avatar initials={initials} />
          : (
              <Pressable
                accessibilityLabel={t`Compte`}
                accessibilityRole="button"
                onPress={
                  () => {
                    onOpenAccount()
                  }
                }
                style={
                  ({ pressed }) => {
                    return styles.pressable(pressed)
                  }
                }
              >
                <Avatar initials={initials} />
              </Pressable>
            )
      }
    </View>
  )
}

const GREETING_TEXT_GAP = 2

const styles = StyleSheet.create({
  greeting: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
    paddingTop: spacing['2'],
  },
  greetingText: {
    flex: 1,
    gap: GREETING_TEXT_GAP,
  },
  pressable: (isPressed: boolean) => {
    return {
      opacity: isPressed ? opacity.pressed : 1,
    }
  },
})

import { Banner, Button, CodeInput, ScreenLayout, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useEffect, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export type CodeScreenProps = {
  readonly email: string;

  /** Why the last try failed. */
  readonly error?: string;
  readonly isSending?: boolean;
  readonly isSubmitting?: boolean;
  readonly onBack?: () => void;
  readonly onResend?: () => void;
  readonly onSubmit?: (code: string) => void;

  /** How many codes were sent; each one makes the user wait before the next. */
  readonly sentCount?: number;
  readonly testID?: string;
}

const CODE_LENGTH = 6
const RESEND_SECONDS = 60
const SECOND_MS = 1_000

/** Asks for the code sent by email, then for the passkey it allows. */
export const CodeScreen = ({
  testID,
  email,
  error,
  isSending = false,
  isSubmitting = false,
  onBack,
  onResend,
  onSubmit,
  sentCount = 1,
}: CodeScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const [code, setCode] = useState('')
  const secondsLeft = useCountdown(sentCount)

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }], title: t`Vérifier votre adresse` }}
      testID={testID}
      topInset={insets.top}
    >
      <Text textColor="secondary">
        {t`Saisissez le code envoyé à ${email}. Il est valable 10 minutes. Votre appareil vous demandera ensuite de créer votre passkey.`}
      </Text>
      {error !== undefined && <Banner message={error} variant="error" />}
      <CodeInput length={CODE_LENGTH} onChangeText={setCode} value={code} autoFocus />
      <Button
        disabled={code.length < CODE_LENGTH}
        loading={isSubmitting}
        onPress={
          () => {
            onSubmit?.(code)
          }
        }
        fullWidth
      >
        {t`Continuer`}
      </Button>
      <Button disabled={secondsLeft > 0 || isSubmitting} loading={isSending} onPress={onResend} variant="ghost" fullWidth>
        {secondsLeft > 0 ? t`Renvoyer un code dans ${secondsLeft} s` : t`Renvoyer un code`}
      </Button>
    </ScreenLayout>
  )
}

/** The seconds left before another code can be asked for, from the start again when `sentCount` changes. */
const useCountdown = (sentCount: number) => {
  const [countdown, setCountdown] = useState({ secondsLeft: RESEND_SECONDS, sentCount })

  if (countdown.sentCount !== sentCount) {
    setCountdown({ secondsLeft: RESEND_SECONDS, sentCount })
  }

  useEffect(() => {
    const endsAt = Date.now() + (RESEND_SECONDS * SECOND_MS)

    const timer = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((endsAt - Date.now()) / SECOND_MS))

      setCountdown({ secondsLeft, sentCount })

      if (secondsLeft === 0) {
        clearInterval(timer)
      }
    }, SECOND_MS)

    return () => {
      clearInterval(timer)
    }
  }, [sentCount])

  return countdown.secondsLeft
}

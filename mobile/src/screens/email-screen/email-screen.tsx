import { Banner, Button, Input, ScreenLayout, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as z from 'zod'

import type { EmailProof } from '@/services/api/sign-in-requests'

export type EmailScreenProps = {
  readonly flow: EmailProof['flow'];

  /** Why the last code was not sent. */
  readonly error?: string;
  readonly isSending?: boolean;
  readonly onBack?: () => void;
  readonly onSubmit?: (proof: EmailProof) => void;
  readonly testID?: string;
}

const MAX_NAME_LENGTH = 100

const emailSchema = z.email()

/** Asks for the address to send a code to, and for the first name of a new account. */
export const EmailScreen = ({ testID, error, flow, isSending = false, onBack, onSubmit }: EmailScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  const { name, setName, email, emailError, nameError, setEmail, submit } = useEmailForm(flow, onSubmit)

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={
        {
          leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }],
          title: flow === 'signUp' ? t`Créer un compte` : t`Récupérer mon compte`,
        }
      }
      testID={testID}
      topInset={insets.top}
    >
      <Text textColor="secondary">
        {
          flow === 'signUp'
            ? (
                <Trans>
                  {'Un code envoyé à votre adresse la vérifie. Elle sert aussi à récupérer votre compte si vous perdez votre passkey.'}
                </Trans>
              )
            : (
                <Trans>
                  {'Un code envoyé à l’adresse de votre compte permet de créer une nouvelle passkey. Vos autres appareils seront déconnectés.'}
                </Trans>
              )
        }
      </Text>
      {error !== undefined && <Banner message={error} variant="error" />}
      {
        flow === 'signUp' && (
          <Input
            accessibilityLabel={t`Prénom`}
            autoComplete="given-name"
            error={nameError}
            label={t`Prénom`}
            maxLength={MAX_NAME_LENGTH}
            onChangeText={setName}
            textContentType="givenName"
            value={name}
          />
        )
      }
      <Input
        accessibilityLabel={t`Adresse e-mail`}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        error={emailError}
        inputMode="email"
        label={t`Adresse e-mail`}
        onChangeText={setEmail}
        onSubmitEditing={submit}
        textContentType="emailAddress"
        value={email}
      />
      <Button loading={isSending} onPress={submit} fullWidth>
        {t`Recevoir un code`}
      </Button>
    </ScreenLayout>
  )
}

const isEmail = (address: unknown): boolean => {
  return z.validate(emailSchema, address)
}

/** What the user typed; its errors show from the first try to submit it. */
const useEmailForm = (flow: EmailProof['flow'], onSubmit?: (proof: EmailProof) => void) => {
  const { t } = useLingui()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [hasTried, setHasTried] = useState(false)

  const address = email.trim()
  const firstName = name.trim()
  const hasName = flow === 'recovery' || firstName !== ''
  const hasEmail = isEmail(address)

  return {
    name,
    setName,
    email,
    emailError: (hasTried && !hasEmail) ? t`Cette adresse e-mail n’est pas valide.` : undefined,
    nameError: (hasTried && !hasName) ? t`Indiquez votre prénom.` : undefined,
    setEmail,
    submit: () => {
      setHasTried(true)

      if (hasName && hasEmail) {
        onSubmit?.(flow === 'signUp' ? { name: firstName, email: address, flow } : { email: address, flow })
      }
    },
  }
}

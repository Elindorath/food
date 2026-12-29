import { Banner, Button, Dialog, ScreenLayout, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

export type SignInScreenProps = {

  /** Why the last try failed. */
  readonly error?: string;

  /** The data of a guest would be lost: confirms before opening an account that exists. */
  readonly isGuest?: boolean;
  readonly isSigningIn?: boolean;
  readonly onClose?: () => void;

  /** Offered once the session of an account has ended. */
  readonly onContinueWithoutAccount?: () => void;
  readonly onRecover?: () => void;
  readonly onSignIn?: () => void;
  readonly onSignUp?: () => void;
  readonly testID?: string;
}

/** The start of the sign-in: with a passkey, or to a new account or a lost passkey. */
export const SignInScreen = ({
  testID,
  error,
  isGuest = false,
  isSigningIn = false,
  onClose,
  onContinueWithoutAccount,
  onRecover,
  onSignIn,
  onSignUp,
}: SignInScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()
  // The way into an account that waits for the confirmation.
  const [pending, setPending] = useState<'recover' | 'signIn'>()

  const enter = (way: 'recover' | 'signIn') => {
    if (way === 'signIn') {
      onSignIn?.()
    } else {
      onRecover?.()
    }
  }

  const ask = isGuest ? setPending : enter

  const cancel = () => {
    setPending(undefined)
  }

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: onClose === undefined ? [] : [{ icon: 'x', label: t`Fermer`, onPress: onClose }], title: t`Connexion` }}
      testID={testID}
      topInset={insets.top}
    >
      <View style={styles.block}>
        <Text accessibilityRole="header" variant="h2">
          <Trans>
            {'Se connecter à Food'}
          </Trans>
        </Text>
        <Text textColor="secondary">
          <Trans>
            {'Votre appareil vous reconnaît avec une passkey : Face ID, votre empreinte ou son code. Aucun mot de passe à retenir.'}
          </Trans>
        </Text>
      </View>
      {error !== undefined && <Banner message={error} variant="error" />}
      <View style={styles.block}>
        <Button
          loading={isSigningIn}
          onPress={
            () => {
              ask('signIn')
            }
          }
          fullWidth
        >
          {t`Se connecter avec une passkey`}
        </Button>
        <Button disabled={isSigningIn} onPress={onSignUp} variant="secondary" fullWidth>
          {t`Créer un compte`}
        </Button>
        <Button
          disabled={isSigningIn}
          onPress={
            () => {
              ask('recover')
            }
          }
          variant="ghost"
          fullWidth
        >
          {t`Passkey perdue ? Récupérer mon compte`}
        </Button>
        {
          onContinueWithoutAccount !== undefined && (
            <Button disabled={isSigningIn} onPress={onContinueWithoutAccount} variant="ghost" fullWidth>
              {t`Continuer sans compte`}
            </Button>
          )
        }
      </View>
      <Dialog
        actions={
          [
            { label: t`Annuler`, onPress: cancel, variant: 'secondary' },
            { label: t`Continuer`, variant: 'destructive', onPress: () => {
              cancel()

              if (pending !== undefined) {
                enter(pending)
              }
            } },
          ]
        }
        message={t`Les recettes, le planning, les courses et le stock de cet appareil seront remplacés par ceux du compte. Pour les garder, créez plutôt un nouveau compte.`}
        onDismiss={cancel}
        title={t`Ouvrir un compte existant ?`}
        visible={pending !== undefined}
      />
    </ScreenLayout>
  )
}

const styles = StyleSheet.create({
  block: {
    gap: spacing['3'],
  },
})

import { Banner, Button, ScreenLayout, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

export type SignInScreenProps = {

  /** Why the last try failed. */
  readonly error?: string;
  readonly isSigningIn?: boolean;
  readonly onClose?: () => void;
  readonly onRecover?: () => void;
  readonly onSignIn?: () => void;
  readonly onSignUp?: () => void;
  readonly testID?: string;
}

/** The start of the sign-in: with a passkey, or to a new account or a lost passkey. */
export const SignInScreen = ({ testID, error, isSigningIn = false, onClose, onRecover, onSignIn, onSignUp }: SignInScreenProps) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()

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
        <Button loading={isSigningIn} onPress={onSignIn} fullWidth>
          {t`Se connecter avec une passkey`}
        </Button>
        <Button disabled={isSigningIn} onPress={onSignUp} variant="secondary" fullWidth>
          {t`Créer un compte`}
        </Button>
        <Button disabled={isSigningIn} onPress={onRecover} variant="ghost" fullWidth>
          {t`Passkey perdue ? Récupérer mon compte`}
        </Button>
      </View>
    </ScreenLayout>
  )
}

const styles = StyleSheet.create({
  block: {
    gap: spacing['3'],
  },
})

import { useLingui } from '@lingui/react/macro'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useState } from 'react'

import { formatAuthError } from '@/components/auth/auth-error'
import { CodeScreen } from '@/screens/code-screen/code-screen'
import { EmailScreen } from '@/screens/email-screen/email-screen'
import { SignInScreen } from '@/screens/sign-in-screen/sign-in-screen'
import { useAccountActions } from '@/services/api/use-account-actions'
import { useEmailCode, usePasskeyRegistration, useSignIn } from '@/services/api/use-sign-in'
import { useSessionState } from '@/session/session'

import type { AuthStackParameterList, RootStackParameterList } from '../types'

import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

type AuthStackScreenProps<Route extends keyof AuthStackParameterList> = CompositeScreenProps<
  NativeStackScreenProps<AuthStackParameterList, Route>,
  NativeStackScreenProps<RootStackParameterList>
>

const Stack = createNativeStackNavigator<AuthStackParameterList>()

/** Sign-in with a passkey, sign-up and account recovery, over the rest of the app. */
const AuthNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen component={SignInRoute} name="signIn" />
      <Stack.Screen component={EmailRoute} name="email" />
      <Stack.Screen component={CodeRoute} name="code" />
    </Stack.Navigator>
  )
}

const CodeRoute = ({ navigation, route }: AuthStackScreenProps<'code'>) => {
  const { i18n } = useLingui()
  const proof = route.params
  const registration = usePasskeyRegistration(proof)
  const emailCode = useEmailCode()
  const [sentCount, setSentCount] = useState(1)

  return (
    <CodeScreen
      email={proof.email}
      error={formatAuthError(i18n, registration.error ?? emailCode.error)}
      isSending={emailCode.isPending}
      isSubmitting={registration.isPending}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onResend={
        () => {
          registration.reset()
          emailCode.mutate(proof, { onSuccess: () => {
            setSentCount((count) => {
              return count + 1
            })
          } })
        }
      }
      onSubmit={
        (code) => {
          emailCode.reset()
          registration.mutate(code, { onSuccess: () => {
            // Closes the whole sign-in.
            navigation.getParent()?.goBack()
          } })
        }
      }
      sentCount={sentCount}
    />
  )
}

const EmailRoute = ({ navigation, route }: AuthStackScreenProps<'email'>) => {
  const { i18n } = useLingui()
  const emailCode = useEmailCode()

  return (
    <EmailScreen
      error={formatAuthError(i18n, emailCode.error)}
      flow={route.params.flow}
      isSending={emailCode.isPending}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onSubmit={
        (proof) => {
          emailCode.mutate(proof, { onSuccess: () => {
            navigation.navigate('code', proof)
          } })
        }
      }
    />
  )
}

const SignInRoute = ({ navigation }: AuthStackScreenProps<'signIn'>) => {
  const { i18n } = useLingui()
  const signIn = useSignIn()
  const { signOut } = useAccountActions()
  const { session, signInRequest } = useSessionState()
  const hasSessionEnded = session === undefined && signInRequest !== 'none'

  return (
    <SignInScreen
      error={formatAuthError(i18n, signIn.error)}
      isGuest={session?.isGuest}
      isSigningIn={signIn.isPending}
      onClose={
        () => {
          navigation.goBack()
        }
      }
      onContinueWithoutAccount={
        hasSessionEnded
          ? () => {
              // Forgets the data of the account: the next request starts as a guest.
              signOut()
              navigation.goBack()
            }
          : undefined
      }
      onRecover={
        () => {
          navigation.navigate('email', { flow: 'recovery' })
        }
      }
      onSignIn={
        () => {
          signIn.mutate(undefined, { onSuccess: () => {
            navigation.goBack()
          } })
        }
      }
      onSignUp={
        () => {
          navigation.navigate('email', { flow: 'signUp' })
        }
      }
    />
  )
}

export { AuthNavigator }

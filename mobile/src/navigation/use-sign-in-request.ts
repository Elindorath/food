import { useEffect } from 'react'

import { answerSignInRequest, useSessionState } from '@/session/session'

import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import type { RootStackParameterList } from './types'

/** Opens the sign-in once the API refuses a request for lack of a session, once until the next one. */
export const useSignInRequest = (navigation: Pick<NativeStackNavigationProp<RootStackParameterList>, 'navigate'>) => {
  const { signInRequest } = useSessionState()

  useEffect(() => {
    if (signInRequest !== 'waiting') {
      return
    }

    answerSignInRequest()
    navigation.navigate('auth', { screen: 'signIn' })
  }, [navigation, signInRequest])
}

import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useUnistyles } from 'react-native-unistyles'

import { AuthNavigator } from '../auth-navigator/auth-navigator'
import { RecipeDetailRoute } from '../recipe-detail-route/recipe-detail-route'
import { RecipeFormRoute } from '../recipe-form-route/recipe-form-route'
import { TabNavigator } from '../tab-navigator/tab-navigator'
import type { RootStackParameterList } from '../types'

const Stack = createNativeStackNavigator<RootStackParameterList>()

/** Routes above the tab bar, which need the bottom safe area. */
const RootNavigator = () => {
  const { rt } = useUnistyles()

  return (
    // The screens decide the style of the status bar on iOS: `StatusBar` has no effect there.
    <Stack.Navigator screenOptions={{ headerShown: false, statusBarStyle: rt.themeName === 'dark' ? 'light' : 'dark' }}>
      <Stack.Screen component={TabNavigator} name="tabs" />
      <Stack.Screen component={RecipeFormRoute} name="recipeForm" options={{ presentation: 'fullScreenModal' }} />
      <Stack.Screen component={RecipeDetailRoute} name="recipeDetail" />
      <Stack.Screen component={AuthNavigator} name="auth" options={{ presentation: 'fullScreenModal' }} />
    </Stack.Navigator>
  )
}

export { RootNavigator }

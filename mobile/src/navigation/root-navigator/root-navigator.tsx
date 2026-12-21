import { createNativeStackNavigator } from '@react-navigation/native-stack'

import { RecipeDetailRoute } from '../recipe-detail-route/recipe-detail-route'
import { RecipeFormRoute } from '../recipe-form-route/recipe-form-route'
import { TabNavigator } from '../tab-navigator/tab-navigator'
import type { RootStackParameterList } from '../types'

const Stack = createNativeStackNavigator<RootStackParameterList>()

/** Routes above the tab bar, which need the bottom safe area. */
const RootNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen component={TabNavigator} name="tabs" />
      <Stack.Screen component={RecipeFormRoute} name="recipeForm" options={{ presentation: 'fullScreenModal' }} />
      <Stack.Screen component={RecipeDetailRoute} name="recipeDetail" />
    </Stack.Navigator>
  )
}

export { RootNavigator }

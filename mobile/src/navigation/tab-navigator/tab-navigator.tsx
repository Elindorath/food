import { useLingui } from '@lingui/react/macro'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context'

import { PlanningScreen } from '@/screens/planning-screen/planning-screen'

import { AppTabBar } from '../app-tab-bar/app-tab-bar'
import { HomeNavigator } from '../home-navigator/home-navigator'
import { InventoryRoute } from '../inventory-route/inventory-route'
import { RecipesNavigator } from '../recipes-navigator/recipes-navigator'
import { ShoppingListRoute } from '../shopping-list-route/shopping-list-route'
import type { TabParameterList } from '../types'

import type { ReactNode } from 'react'

const Tab = createBottomTabNavigator<TabParameterList>()

export const TabNavigator = () => {
  const { t } = useLingui()

  return (
    <Tab.Navigator
      screenLayout={
        ({ children }) => {
          return (
            <AboveTabBar>
              {children}
            </AboveTabBar>
          )
        }
      }
      screenOptions={{ headerShown: false }}
      tabBar={
        (props) => {
          return <AppTabBar {...props} />
        }
      }
    >
      <Tab.Screen component={HomeNavigator} name="home" options={{ title: t`Accueil` }} />
      <Tab.Screen component={RecipesNavigator} name="recipes" options={{ title: t`Recettes` }} />
      <Tab.Screen component={PlanningScreen} name="planning" options={{ title: t`Planning` }} />
      <Tab.Screen component={ShoppingListRoute} name="shoppingList" options={{ title: t`Courses` }} />
      <Tab.Screen component={InventoryRoute} name="inventory" options={{ title: t`Stock` }} />
    </Tab.Navigator>
  )
}

/** The tab bar already covers the bottom safe area, so the screens above it get none. */
const AboveTabBar = ({ children }: { readonly children: ReactNode; }) => {
  const insets = useSafeAreaInsets()

  return (
    <SafeAreaInsetsContext value={{ ...insets, bottom: 0 }}>
      {children}
    </SafeAreaInsetsContext>
  )
}

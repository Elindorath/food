import { useLingui } from '@lingui/react/macro'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'

import { AppTabBar } from '../app-tab-bar/app-tab-bar'
import { HomeNavigator } from '../home-navigator/home-navigator'
import { InventoryRoute } from '../inventory-route/inventory-route'
import { PlanningRoute } from '../planning-route/planning-route'
import { RecipesNavigator } from '../recipes-navigator/recipes-navigator'
import { ShoppingListRoute } from '../shopping-list-route/shopping-list-route'
import type { RootStackScreenProps, TabParameterList } from '../types'
import { useAppRequests } from '../use-app-requests'

import { AboveTabBar } from './above-tab-bar'

const Tab = createBottomTabNavigator<TabParameterList>()

/**
 * The five tabs; the expiry reminders are scheduled, and open what they point at, while they show. The sign-in opens
 * over them once the API asks for a session.
 */
export const TabNavigator = ({ navigation }: RootStackScreenProps<'tabs'>) => {
  const { t } = useLingui()

  useAppRequests(navigation)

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
      screenOptions={{ animation: 'fade', headerShown: false }}
      tabBar={
        (props) => {
          return <AppTabBar {...props} />
        }
      }
    >
      <Tab.Screen component={HomeNavigator} name="home" options={{ title: t`Accueil` }} />
      <Tab.Screen component={RecipesNavigator} name="recipes" options={{ title: t`Recettes` }} />
      <Tab.Screen component={PlanningRoute} name="planning" options={{ title: t`Planning` }} />
      <Tab.Screen component={ShoppingListRoute} name="shoppingList" options={{ title: t`Courses` }} />
      <Tab.Screen component={InventoryRoute} name="inventory" options={{ title: t`Stock` }} />
    </Tab.Navigator>
  )
}

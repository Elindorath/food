import { useLingui } from '@lingui/react/macro'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

import { languageOptions, themeOptions, unitSystemOptions, useSettings } from '@/account/settings'
import { AccountScreen } from '@/screens/account-screen/account-screen'
import { FoodPreferencesScreen } from '@/screens/food-preferences-screen/food-preferences-screen'
import { HomeScreen } from '@/screens/home-screen/home-screen'
import { OptionScreen } from '@/screens/option-screen/option-screen'
import { RemindersScreen } from '@/screens/reminders-screen/reminders-screen'

import appConfig from '../../../app.json'

import type { HomeStackParameterList, RootStackParameterList, TabParameterList } from '../types'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const Stack = createNativeStackNavigator<HomeStackParameterList>()

type HomeRouteProps = CompositeScreenProps<
  HomeStackScreenProps<'homeRoot'>,
  CompositeScreenProps<BottomTabScreenProps<TabParameterList>, NativeStackScreenProps<RootStackParameterList>>
>

type HomeStackScreenProps<Route extends keyof HomeStackParameterList> = NativeStackScreenProps<HomeStackParameterList, Route>

/** Signed out until sign-in exists. */
const AccountRoute = ({ navigation }: HomeStackScreenProps<'account'>) => {
  const { settings } = useSettings()

  return (
    <AccountScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onOpenFoodPreferences={
        () => {
          navigation.navigate('foodPreferences')
        }
      }
      onOpenLanguage={
        () => {
          navigation.navigate('language')
        }
      }
      onOpenReminders={
        () => {
          navigation.navigate('reminders')
        }
      }
      onOpenTheme={
        () => {
          navigation.navigate('theme')
        }
      }
      onOpenUnitSystem={
        () => {
          navigation.navigate('unitSystem')
        }
      }
      settings={settings}
      version={appConfig.expo.version}
    />
  )
}

const FoodPreferencesRoute = ({ navigation }: HomeStackScreenProps<'foodPreferences'>) => {
  const { settings, updateSettings } = useSettings()

  return (
    <FoodPreferencesScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={updateSettings}
      value={settings}
    />
  )
}

const HomeNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen component={HomeRoute} name="homeRoot" />
      <Stack.Screen component={AccountRoute} name="account" />
      <Stack.Screen component={FoodPreferencesRoute} name="foodPreferences" />
      <Stack.Screen component={LanguageRoute} name="language" />
      <Stack.Screen component={UnitSystemRoute} name="unitSystem" />
      <Stack.Screen component={ThemeRoute} name="theme" />
      <Stack.Screen component={RemindersRoute} name="reminders" />
    </Stack.Navigator>
  )
}

/** Welcome panels until planning, stock and shopping data exist. */
const HomeRoute = ({ navigation }: HomeRouteProps) => {
  return (
    <HomeScreen
      onAddRecipe={
        () => {
          navigation.navigate('recipeForm')
        }
      }
      onOpenAccount={
        () => {
          navigation.navigate('account')
        }
      }
      onOpenInventory={
        () => {
          navigation.navigate('inventory')
        }
      }
      onOpenPlanning={
        () => {
          navigation.navigate('planning')
        }
      }
      isFirstLaunch
    />
  )
}

const LanguageRoute = ({ navigation }: HomeStackScreenProps<'language'>) => {
  const { settings, updateSettings } = useSettings()
  const { i18n, t } = useLingui()

  return (
    <OptionScreen
      footnote={t`Les noms d’ingrédients, de catégories, de rayons et d’unités suivent la langue, comme les dates. Vos recettes restent telles que vous les avez écrites.`}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={
        (language) => {
          updateSettings({ language })
        }
      }
      options={languageOptions(i18n)}
      sectionTitle={t`Langue de l’app`}
      title={t`Langue`}
      value={settings.language}
    />
  )
}

const RemindersRoute = ({ navigation }: HomeStackScreenProps<'reminders'>) => {
  const { settings, updateSettings } = useSettings()

  return (
    <RemindersScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={
        (reminder) => {
          updateSettings({ reminder })
        }
      }
      value={settings.reminder}
    />
  )
}

const ThemeRoute = ({ navigation }: HomeStackScreenProps<'theme'>) => {
  const { settings, updateSettings } = useSettings()
  const { i18n, t } = useLingui()

  return (
    <OptionScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={
        (theme) => {
          updateSettings({ theme })
        }
      }
      options={themeOptions(i18n)}
      sectionTitle={t`Apparence`}
      title={t`Thème`}
      value={settings.theme}
    />
  )
}

const UnitSystemRoute = ({ navigation }: HomeStackScreenProps<'unitSystem'>) => {
  const { settings, updateSettings } = useSettings()
  const { i18n, t } = useLingui()

  return (
    <OptionScreen
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={
        (unitSystem) => {
          updateSettings({ unitSystem })
        }
      }
      options={unitSystemOptions(i18n)}
      sectionTitle={t`Unités`}
      title={t`Système d’unités`}
      value={settings.unitSystem}
    />
  )
}

export { AccountRoute, FoodPreferencesRoute, HomeNavigator, HomeRoute, LanguageRoute, RemindersRoute, ThemeRoute, UnitSystemRoute }

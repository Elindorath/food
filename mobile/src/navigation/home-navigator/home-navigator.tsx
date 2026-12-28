import { useLingui } from '@lingui/react/macro'
import { createNativeStackNavigator } from '@react-navigation/native-stack'

import { languageOptions, themeOptions, unitSystemOptions, useSettings } from '@/account/settings'
import { OptionScreen } from '@/screens/option-screen/option-screen'

import { HomeRoute } from '../home-route/home-route'
import type { HomeStackParameterList } from '../types'

import { AccountRoute } from './account-route'
import { FoodPreferencesRoute } from './food-preferences-route'
import { RemindersRoute } from './reminders-route'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const Stack = createNativeStackNavigator<HomeStackParameterList>()

type HomeStackScreenProps<Route extends keyof HomeStackParameterList> = NativeStackScreenProps<HomeStackParameterList, Route>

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

export { HomeNavigator, LanguageRoute, ThemeRoute, UnitSystemRoute }

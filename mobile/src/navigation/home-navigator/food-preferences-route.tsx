import { useState } from 'react'

import { useSettings } from '@/account/settings'
import { FoodPreferencesScreen } from '@/screens/food-preferences-screen/food-preferences-screen'
import { useClimateZones } from '@/services/api/use-climate-zones'
import { useIngredientOptions } from '@/services/api/use-ingredient-options'

import type { HomeStackParameterList } from '../types'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

/** The food preferences, with the climate zones and suggestions for the typed ingredient to avoid. */
export const FoodPreferencesRoute = ({ navigation }: NativeStackScreenProps<HomeStackParameterList, 'foodPreferences'>) => {
  const { settings, updateSettings } = useSettings()
  const [ingredientQuery, setIngredientQuery] = useState('')
  const { data: climateZones } = useClimateZones()
  const ingredients = useIngredientOptions(ingredientQuery)

  return (
    <FoodPreferencesScreen
      climateZones={
        climateZones?.map(({ code, label }) => {
          return { label, value: code }
        })
      }
      ingredientOptions={
        ingredients.map(({ id, name }) => {
          return { id, name }
        })
      }
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onChange={updateSettings}
      onIngredientQueryChange={setIngredientQuery}
      value={settings}
    />
  )
}

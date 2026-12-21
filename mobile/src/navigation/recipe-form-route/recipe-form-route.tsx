import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'

import { useRecipeCreation } from '@/services/api/use-recipe-creation'

import type { RootStackParameterList } from '../types'

import { RecipeEdition } from './recipe-edition'
import { RecipeForm } from './recipe-form'

import type { NativeStackScreenProps } from '@react-navigation/native-stack'

const RecipeCreation = ({ onClose }: { readonly onClose: () => void; }) => {
  const recipeCreation = useRecipeCreation(onClose)

  return (
    <RecipeForm
      isSubmitting={recipeCreation.isPending}
      onClose={onClose}
      onSubmit={recipeCreation.create}
      submitError={recipeCreation.error}
    />
  )
}

// Native modal above the root provider's host: its sheets need their own provider.
const RecipeFormRoute = ({ navigation, route }: NativeStackScreenProps<RootStackParameterList, 'recipeForm'>) => {
  const close = () => {
    navigation.goBack()
  }

  return (
    <BottomSheetModalProvider>
      {
        route.params === undefined
          ? <RecipeCreation onClose={close} />
          : <RecipeEdition onClose={close} recipeId={route.params.recipeId} />
      }
    </BottomSheetModalProvider>
  )
}

export { RecipeFormRoute }

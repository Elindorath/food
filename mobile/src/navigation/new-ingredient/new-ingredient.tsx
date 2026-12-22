import { useLingui } from '@lingui/react/macro'
import { useRef, useState } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { NewIngredientSheet } from '@/components/ingredient/new-ingredient-sheet'
import { isRetryable } from '@/services/api/is-retryable'
import { useAisleKinds } from '@/services/api/use-aisle-kinds'
import { useIngredientCreation } from '@/services/api/use-ingredient-creation'
import { useMeasuredUnits } from '@/services/api/use-units'

import type { Ingredient } from '@/services/api/gen/types/Ingredient'

type NewIngredientProps = {
  readonly onCreated: OnCreated;
  readonly onDismiss: () => void;

  /** The typed text to create an ingredient from; the sheet is open while it is set. */
  readonly name?: string;
}

type OnCreated = (ingredient: Ingredient) => void

/** The « Nouvel ingrédient » sheet of a route: `open` shows it for a typed text, and gives the ingredient created to `onCreated`. */
export const useNewIngredient = () => {
  const [name, setName] = useState<string>()
  const onCreatedRef = useRef<OnCreated>(undefined)

  const close = () => {
    setName(undefined)
  }

  return {
    sheet: (
      <NewIngredient
        name={name}
        onCreated={
          (ingredient) => {
            onCreatedRef.current?.(ingredient)
            close()
          }
        }
        onDismiss={close}
      />
    ),
    open: (typedName: string, onCreated: OnCreated) => {
      onCreatedRef.current = onCreated
      setName(typedName)
    },
  }
}

/** The « Nouvel ingrédient » sheet, with the aisles and units it offers and the creation it sends. */
const NewIngredient = ({ name, onCreated, onDismiss }: NewIngredientProps) => {
  const { t } = useLingui()
  const insets = useSafeAreaInsets()
  const aisles = useAisleKinds()
  const units = useMeasuredUnits()
  const creation = useIngredientCreation(onCreated)
  // Kept while the sheet closes, so that its content does not change before it is hidden.
  const [shownName, setShownName] = useState(name ?? '')

  if (name !== undefined && name !== shownName) {
    setShownName(name)
  }

  const errorMessage = (creation.error !== null && isRetryable(creation.error))
    ? t`Création impossible. Vérifiez la connexion et réessayez.`
    : t`L’ingrédient n’a pas pu être créé.`

  return (
    <NewIngredientSheet
      aisles={aisles.data ?? []}
      bottomInset={insets.bottom}
      error={creation.error === null ? undefined : errorMessage}
      isCreating={creation.isPending}
      key={shownName}
      name={shownName}
      onCreate={creation.create}
      onDismiss={
        () => {
          creation.reset()
          onDismiss()
        }
      }
      topInset={insets.top}
      units={units.data ?? []}
      visible={name !== undefined}
    />
  )
}

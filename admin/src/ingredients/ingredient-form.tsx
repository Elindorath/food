import { useState } from 'react'

import { labelOf, toOptions, useReferences } from '@/api/use-references'
import { SelectField, TextField } from '@/components/fields'

import { isNutrientText, NUTRIENTS, toDraft, toPatch } from './ingredient-draft'
import { DIET_LABELS, KIND_LABELS, PRESENCE_LABELS, toLabelOptions, UNKNOWN } from './ingredient-labels'

import type { ReactNode } from 'react'

import type { AdminIngredient } from '@/api/gen/types/AdminIngredient'
import type { AdminIngredientPatch } from '@/api/gen/types/AdminIngredientPatch'

import type { IngredientDraft, Nutrient } from './ingredient-draft'

const NUTRIENT_LABELS: { readonly [Name in Nutrient]: string } = {
  carbs: 'Glucides (g)',
  fat: 'Lipides (g)',
  fiber: 'Fibres (g)',
  kcal: 'Énergie (kcal)',
  protein: 'Protéines (g)',
}

const UNKNOWN_OPTION = { label: UNKNOWN, value: '' }

type IngredientFormProperties = {
  readonly ingredient: AdminIngredient;
  readonly onSubmit: (patch: AdminIngredientPatch) => void;

  /** The end of the form; `isDisabled` while there is nothing to save, or a field to correct. */
  readonly renderActions: (isDisabled: boolean) => ReactNode;
}

const IngredientForm = ({ ingredient, onSubmit, renderActions }: IngredientFormProperties) => {
  const references = useReferences()
  const [draft, setDraft] = useState(() => {
    return toDraft(ingredient)
  })
  const patch = toPatch(ingredient, draft)
  const isValid = draft.name.trim() !== '' && NUTRIENTS.every((nutrient) => {
    return isNutrientText(draft[nutrient])
  })

  const setMember = (member: keyof IngredientDraft) => {
    return (value: string) => {
      setDraft((current) => {
        return { ...current, [member]: value }
      })
    }
  }

  return (
    <form
      onSubmit={
        (submission) => {
          submission.preventDefault()
          onSubmit(patch)
        }
      }
    >
      <TextField error={draft.name.trim() === '' ? 'Le nom est requis.' : ''} label="Nom" onChange={setMember('name')} value={draft.name} />
      <div className="columns">
        <SelectField label="Type" onChange={setMember('kind')} options={[{ label: 'Non précisé', value: '' }, ...toLabelOptions(KIND_LABELS)]} value={draft.kind} />
        <SelectField label="Rayon" onChange={setMember('defaultAisleCode')} options={toOptions(references?.aisles)} value={draft.defaultAisleCode} />
        <SelectField
          label="Unité par défaut"
          onChange={setMember('defaultUnitCode')}
          options={
            ingredient.unitCodes.map((code) => {
              return { label: labelOf(references?.units, code), value: code }
            })
          }
          value={draft.defaultUnitCode}
        />
      </div>
      <fieldset>
        <legend>
          {'Régime et allergènes'}
        </legend>
        <div className="columns">
          <SelectField label="Régime" onChange={setMember('diet')} options={[UNKNOWN_OPTION, ...toLabelOptions(DIET_LABELS)]} value={draft.diet} />
          <SelectField label="Gluten" onChange={setMember('gluten')} options={toLabelOptions(PRESENCE_LABELS)} value={draft.gluten} />
          <SelectField label="Lactose" onChange={setMember('lactose')} options={toLabelOptions(PRESENCE_LABELS)} value={draft.lactose} />
        </div>
        <p className="hint">
          {'Un ingrédient inconnu est écarté par les filtres, comme s’il contenait l’allergène.'}
        </p>
      </fieldset>
      <fieldset>
        <legend>
          {'Valeurs pour 100 g'}
        </legend>
        <div className="columns">
          {
            NUTRIENTS.map((nutrient) => {
              return (
                <TextField
                  error={isNutrientText(draft[nutrient]) ? '' : 'Un nombre positif, ou rien.'}
                  inputMode="decimal"
                  key={nutrient}
                  label={NUTRIENT_LABELS[nutrient]}
                  onChange={setMember(nutrient)}
                  value={draft[nutrient]}
                />
              )
            })
          }
        </div>
      </fieldset>
      {renderActions(!isValid || Object.keys(patch).length === 0)}
    </form>
  )
}

export { IngredientForm }

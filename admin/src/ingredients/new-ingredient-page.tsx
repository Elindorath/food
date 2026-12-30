import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { createIngredient } from '@/api/gen/clients/createIngredient'
import { keys } from '@/api/keys'
import { toOptions, useReferences } from '@/api/use-references'
import { SelectField, TextField } from '@/components/fields'
import { Notice } from '@/components/notice'
import { goTo, routeOf } from '@/routing/use-route'
import { messageOf } from '@/utils/message-of'

const NewIngredientPage = () => {
  const queryClient = useQueryClient()
  const references = useReferences()
  const [ingredientName, setIngredientName] = useState('')
  const [aisleCode, setAisleCode] = useState('')
  const [unitCode, setUnitCode] = useState('')

  const create = useMutation({
    mutationFn: async () => {
      const unit = references?.units.find(({ code }) => {
        return code === unitCode
      })

      if (unit === undefined) {
        throw new TypeError(`Unknown unit ${unitCode}`)
      }

      return createIngredient({ body: { name: ingredientName.trim(), defaultAisleCode: aisleCode, defaultUnitCode: unit.code, measures: [unit.dimension] } }).unwrap()
    },
    onSuccess: async ({ id }) => {
      goTo(`ingredients/${id}`)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.ingredientLists }),
        queryClient.invalidateQueries({ queryKey: keys.summary }),
      ])
    },
  })

  return (
    <>
      <a href={routeOf('ingredients')}>
        {'← Ingrédients'}
      </a>
      <h1>
        {'Nouvel ingrédient'}
      </h1>
      <form
        onSubmit={
          (submission) => {
            submission.preventDefault()
            create.mutate()
          }
        }
      >
        <TextField label="Nom" onChange={setIngredientName} value={ingredientName} />
        <div className="columns">
          <SelectField label="Rayon" onChange={setAisleCode} options={[{ label: 'Choisir…', value: '' }, ...toOptions(references?.aisles)]} value={aisleCode} />
          <SelectField label="Unité par défaut" onChange={setUnitCode} options={[{ label: 'Choisir…', value: '' }, ...toOptions(references?.units)]} value={unitCode} />
        </div>
        <p className="hint">
          {'L’ingrédient accepte toutes les unités du même genre (masse, volume ou nombre). Régime, allergènes et valeurs se complètent ensuite.'}
        </p>
        {
          create.error !== null && (
            <Notice tone="error">
              {messageOf(create.error)}
            </Notice>
          )
        }
        <div className="actions">
          <button className="button primary" disabled={create.isPending || ingredientName.trim() === '' || aisleCode === '' || unitCode === ''} type="submit">
            {'Créer'}
          </button>
        </div>
      </form>
    </>
  )
}

export { NewIngredientPage }

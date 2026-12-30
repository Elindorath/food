import { useId, useState } from 'react'

import { labelOf, toOptions, useReferences } from '@/api/use-references'
import { SelectField, TextField } from '@/components/fields'

import { IngredientSearch } from './ingredient-search'
import { invalidMembersOf, isMinutesText, isQuantityText, toPatch } from './recipe-draft'

import type { ReactNode } from 'react'

import type { Recipe } from '@/api/gen/types/Recipe'
import type { RecipePatch } from '@/api/gen/types/RecipePatch'

import type { IngredientLine, RecipeDraft, StepLine } from './recipe-draft'

const DIFFICULTIES = ['1', '2', '3', '4', '5'].map((value) => {
  return { label: `${value} sur 5`, value }
})
const MINUTES_ERROR = 'Un nombre entier de minutes, ou rien.'

type RecipeFormProperties = {
  readonly initial: RecipeDraft;
  readonly onSubmit: (patch: RecipePatch) => void;
  readonly recipe: Recipe;

  /** The end of the form; `isDisabled` while there is nothing to save, or a field to correct. */
  readonly renderActions: (isDisabled: boolean) => ReactNode;
}

const RecipeForm = ({ initial, onSubmit, recipe, renderActions }: RecipeFormProperties) => {
  const references = useReferences()
  const descriptionId = useId()
  const [draft, setDraft] = useState(initial)
  const invalidMembers = invalidMembersOf(draft, initial)
  const patch = toPatch(recipe, initial, draft)
  const initialMinutes = new Map(initial.steps.map(({ key, minutes }) => {
    return [key, minutes]
  }))

  const change = (members: Partial<RecipeDraft>) => {
    setDraft((current) => {
      return { ...current, ...members }
    })
  }

  const changeIngredient = (key: string, members: Partial<IngredientLine>) => {
    change({
      ingredients: draft.ingredients.map((line) => {
        return line.key === key ? { ...line, ...members } : line
      }),
    })
  }

  const changeStep = (key: string, members: Partial<StepLine>) => {
    change({
      steps: draft.steps.map((line) => {
        return line.key === key ? { ...line, ...members } : line
      }),
    })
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
      <TextField
        error={invalidMembers.has('title') ? 'Le titre est requis.' : ''}
        label="Titre"
        onChange={
          (title) => {
            change({ title })
          }
        }
        value={draft.title}
      />
      <div className="field">
        <label htmlFor={descriptionId}>
          {'Description'}
        </label>
        <textarea
          id={descriptionId}
          onChange={
            ({ target }) => {
              change({ description: target.value })
            }
          }
          rows={3}
          value={draft.description}
        />
      </div>
      {
        recipe.photoUrl !== null && (
          <label className="checkbox">
            <input
              checked={!draft.hasPhoto}
              onChange={
                ({ target }) => {
                  change({ hasPhoto: !target.checked })
                }
              }
              type="checkbox"
            />
            {'Retirer la photo'}
          </label>
        )
      }
      <div className="columns">
        <SelectField
          label="Type de plat"
          onChange={
            (dishTypeCode) => {
              change({ dishTypeCode })
            }
          }
          options={toOptions(references?.dishTypes)}
          value={draft.dishTypeCode}
        />
        <SelectField
          label="Difficulté"
          onChange={
            (difficulty) => {
              change({ difficulty })
            }
          }
          options={DIFFICULTIES}
          value={draft.difficulty}
        />
        <TextField
          error={invalidMembers.has('servings') ? 'Un nombre entier, de 1 à 100.' : ''}
          inputMode="numeric"
          label="Portions"
          onChange={
            (servings) => {
              change({ servings })
            }
          }
          value={draft.servings}
        />
        <TextField
          error={invalidMembers.has('prepMinutes') ? MINUTES_ERROR : ''}
          inputMode="numeric"
          label="Préparation (min)"
          onChange={
            (prepMinutes) => {
              change({ prepMinutes })
            }
          }
          value={draft.prepMinutes}
        />
        <TextField
          error={invalidMembers.has('cookMinutes') ? MINUTES_ERROR : ''}
          inputMode="numeric"
          label="Cuisson (min)"
          onChange={
            (cookMinutes) => {
              change({ cookMinutes })
            }
          }
          value={draft.cookMinutes}
        />
      </div>
      <fieldset>
        <legend>
          {'Ingrédients'}
        </legend>
        <ul className="lines">
          {
            draft.ingredients.map(({ ingredient, key, quantity, unitCode }) => {
              return (
                <li aria-label={ingredient.name} key={key}>
                  <span className="line-name">
                    {ingredient.name}
                  </span>
                  <TextField
                    error={isQuantityText(quantity) ? '' : 'Un nombre positif.'}
                    inputMode="decimal"
                    label="Quantité"
                    onChange={
                      (value) => {
                        changeIngredient(key, { quantity: value })
                      }
                    }
                    value={quantity}
                  />
                  <SelectField
                    label="Unité"
                    onChange={
                      (value) => {
                        changeIngredient(key, { unitCode: value })
                      }
                    }
                    options={
                      ingredient.unitCodes.map((code) => {
                        return { label: labelOf(references?.units, code), value: code }
                      })
                    }
                    value={unitCode}
                  />
                  <button
                    className="button"
                    onClick={
                      () => {
                        change({
                          ingredients: draft.ingredients.filter((line) => {
                            return line.key !== key
                          }),
                        })
                      }
                    }
                    type="button"
                  >
                    {'Retirer'}
                  </button>
                </li>
              )
            })
          }
        </ul>
        <IngredientSearch
          excludedIds={
            new Set(draft.ingredients.map(({ ingredient }) => {
              return ingredient.id
            }))
          }
          onSelect={
            (ingredient) => {
              change({ ingredients: [...draft.ingredients, { ingredient, key: ingredient.id, quantity: '1', unitCode: ingredient.defaultUnitCode }] })
            }
          }
        />
      </fieldset>
      <fieldset>
        <legend>
          {'Étapes'}
        </legend>
        <ol className="lines">
          {
            draft.steps.map(({ instruction, key, minutes }, index) => {
              const label = `Étape ${index + 1}`

              return (
                <li aria-label={label} key={key}>
                  <div className="field line-name">
                    <label htmlFor={`step-${key}`}>
                      {label}
                    </label>
                    <textarea
                      aria-invalid={instruction.trim() === ''}
                      id={`step-${key}`}
                      onChange={
                        ({ target }) => {
                          changeStep(key, { instruction: target.value })
                        }
                      }
                      rows={2}
                      value={instruction}
                    />
                  </div>
                  <TextField
                    error={isMinutesText(minutes, initialMinutes.get(key)) ? '' : MINUTES_ERROR}
                    inputMode="numeric"
                    label="Durée (min)"
                    onChange={
                      (value) => {
                        changeStep(key, { minutes: value })
                      }
                    }
                    value={minutes}
                  />
                  <button
                    className="button"
                    onClick={
                      () => {
                        change({
                          steps: draft.steps.filter((line) => {
                            return line.key !== key
                          }),
                        })
                      }
                    }
                    type="button"
                  >
                    {'Retirer'}
                  </button>
                </li>
              )
            })
          }
        </ol>
        <button
          className="button"
          onClick={
            () => {
              change({ steps: [...draft.steps, { instruction: '', key: crypto.randomUUID(), minutes: '' }] })
            }
          }
          type="button"
        >
          {'Ajouter une étape'}
        </button>
      </fieldset>
      {renderActions(invalidMembers.size > 0 || Object.keys(patch).length === 0)}
    </form>
  )
}

export { RecipeForm }

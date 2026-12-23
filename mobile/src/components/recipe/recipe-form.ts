import { generateId } from '@/services/api/generate-id'

import type { Option } from '@/account/settings'

type IngredientOption = {
  id: string;
  name: string;
  defaultUnitCode?: string;

  /** The units the ingredient is measured in; every unit when missing. */
  unitCodes?: string[];
}

type RecipeFormData = {

  /** From 1 (très facile) to 5 (expert). */
  difficulty: number;
  dishTypeCode: string;
  ingredients: RecipeFormIngredient[];
  servings: number;
  steps: Array<{ instruction: string; duration?: number; }>;
  title: string;

  /** In minutes. */
  cookingTime?: number;
  description?: string;
  photo?: RecipeFormPhoto;

  /** In minutes. */
  preparationTime?: number;
}

type RecipeFormDishType = {
  code: string;
  label: string;
}

type RecipeFormErrors = {
  difficulty: boolean;
  dishType: boolean;

  /** Positions of the ingredients without a positive quantity. */
  quantities: number[];
  title: boolean;

  /** Positions of the ingredients without a unit. */
  units: number[];
}

type RecipeFormIngredient = {

  ingredientId: string;
  name: string;
  quantity: number;
  unitCode: string;

  /** The units the ingredient is measured in; every unit when missing. */
  unitCodes?: string[];
}

/** The photo of the recipe, or one just picked, still on the device. The API knows it by `id`. */
type RecipeFormPhoto = {
  id: string;
  uri: string;
}

/** The sections that hold a field to check. */
type RecipeFormSection = 'dishType' | 'infos' | 'ingredients' | 'title'

/** Sets one of the values of the form. */
type RecipeFormUpdate = <Key extends keyof RecipeFormValues>(key: Key, value: RecipeFormValues[Key]) => void

/**
 * Values as typed: numbers stay text until the form is submitted.
 * `key` identifies an ingredient or a step while it is moved or removed; it is not submitted.
 */
type RecipeFormValues = {
  cookingTime: string;
  description: string;
  difficulty: string;
  dishTypeCode: string;
  ingredients: Array<{ ingredientId: string; key: string; name: string; quantity: string; unitCode: string; unitCodes?: string[]; }>;
  preparationTime: string;
  servings: number;
  steps: Array<{ duration: string; instruction: string; key: string; }>;
  title: string;
  photo?: RecipeFormPhoto;
}

type UnitOption = {

  /** Shown in the field, e.g. « g ». */
  abbreviation: string;
  code: string;

  /** Shown in the list after the abbreviation, e.g. « grammes ». */
  name: string;

  /** For a unit of the system not chosen: the scale its quantities show on. It is offered only where it is already selected. */
  scale?: UnitScale;

  /** Grams or millilitres in one unit; missing for a count. */
  toBase?: number;
}

type UnitScale = 'metricMass' | 'metricVolume' | 'usMass' | 'usVolume'

/** A unit written out (« pièce ») has no abbreviation. */
const formatUnit = (unit?: UnitOption) => {
  return unit?.abbreviation === '' ? unit.name : unit?.abbreviation
}

/** The units to choose among: those of the chosen system and of both, and the one selected. */
const offeredUnits = <Unit extends UnitOption>(units: Unit[], selectedCode?: string) => {
  return units.filter(({ code, scale }) => {
    return scale === undefined || code === selectedCode
  })
}

/** The units offered as options, each labeled as in its field. */
const unitOptions = (units: UnitOption[], selectedCode?: string): Array<Option<string>> => {
  return offeredUnits(units, selectedCode).map((unit) => {
    return { label: formatUnit(unit) ?? '', value: unit.code }
  })
}

const DEFAULT_SERVINGS = 4

/** Longest texts the API accepts. */
const MAX_TITLE_LENGTH = 200
const MAX_DESCRIPTION_LENGTH = 5_000
const MAX_INSTRUCTION_LENGTH = 2_000

const countErrors = (errors: RecipeFormErrors) => {
  return Number(errors.title) + Number(errors.difficulty) + Number(errors.dishType) + errors.quantities.length + errors.units.length
}

const createEmptyStep = () => {
  return { duration: '', instruction: '', key: generateId() }
}

/** The first section, from the top, with a field to fix. */
const firstErrorSection = (errors: RecipeFormErrors): RecipeFormSection | undefined => {
  if (errors.title) {
    return 'title'
  }

  if (errors.difficulty) {
    return 'infos'
  }

  if (errors.dishType) {
    return 'dishType'
  }

  return errors.quantities.length + errors.units.length > 0 ? 'ingredients' : undefined
}

/** Undefined unless the text is a whole number of minutes. */
const parseMinutes = (text: string) => {
  const value = Number(text.trim())

  return (text.trim() !== '' && Number.isSafeInteger(value)) ? value : undefined
}

/** Accepts a decimal comma; undefined unless the text is a positive number. */
const parseQuantity = (text: string) => {
  const value = Number(text.trim().replace(',', '.'))

  return (text.trim() !== '' && Number.isFinite(value) && value > 0) ? value : undefined
}

const positionsWhere = <Item>(items: Item[], isMatch: (item: Item) => boolean) => {
  return items.flatMap((item, index) => {
    return isMatch(item) ? index : []
  })
}

/** Expects valid values; steps without text are left out. */
const toFormData = (values: RecipeFormValues): RecipeFormData => {
  return {
    cookingTime: parseMinutes(values.cookingTime),
    description: values.description.trim() === '' ? undefined : values.description.trim(),
    difficulty: Number(values.difficulty),
    dishTypeCode: values.dishTypeCode,
    ingredients: values.ingredients.map(({ ingredientId, name, quantity, unitCode }) => {
      return { ingredientId, name, quantity: parseQuantity(quantity) ?? 0, unitCode }
    }),
    photo: values.photo,
    preparationTime: parseMinutes(values.preparationTime),
    servings: values.servings,
    steps: values.steps
      .filter((step) => {
        return step.instruction.trim() !== ''
      })
      .map((step) => {
        return { duration: parseMinutes(step.duration), instruction: step.instruction.trim() }
      }),
    title: values.title.trim(),
  }
}

/** A new recipe starts with one empty step. */
const toFormValues = (formData?: RecipeFormData): RecipeFormValues => {
  return {
    cookingTime: toText(formData?.cookingTime),
    description: formData?.description ?? '',
    difficulty: toText(formData?.difficulty),
    dishTypeCode: formData?.dishTypeCode ?? '',
    ingredients: (formData?.ingredients ?? []).map((ingredient) => {
      return { ...ingredient, key: generateId(), quantity: toText(ingredient.quantity) }
    }),
    photo: formData?.photo,
    preparationTime: toText(formData?.preparationTime),
    servings: formData?.servings ?? DEFAULT_SERVINGS,
    steps: formData === undefined
      ? [createEmptyStep()]
      : formData.steps.map((step) => {
          return { duration: toText(step.duration), instruction: step.instruction, key: generateId() }
        }),
    title: formData?.title ?? '',
  }
}

const toText = (value?: number) => {
  return value === undefined ? '' : String(value)
}

const validate = (values: RecipeFormValues): RecipeFormErrors => {
  return {
    difficulty: values.difficulty === '',
    dishType: values.dishTypeCode === '',
    quantities: positionsWhere(values.ingredients, (ingredient) => {
      return parseQuantity(ingredient.quantity) === undefined
    }),
    title: values.title.trim() === '',
    units: positionsWhere(values.ingredients, (ingredient) => {
      return ingredient.unitCode === ''
    }),
  }
}

export {
  countErrors,
  createEmptyStep,
  DEFAULT_SERVINGS,
  firstErrorSection,
  formatUnit,
  MAX_DESCRIPTION_LENGTH,
  MAX_INSTRUCTION_LENGTH,
  MAX_TITLE_LENGTH,
  offeredUnits,
  parseQuantity,
  toFormData,
  toFormValues,
  unitOptions,
  validate,
}
export type {
  IngredientOption,
  RecipeFormData,
  RecipeFormDishType,
  RecipeFormErrors,
  RecipeFormIngredient,
  RecipeFormPhoto,
  RecipeFormSection,
  RecipeFormUpdate,
  RecipeFormValues,
  UnitOption,
  UnitScale,
}

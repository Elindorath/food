import * as z from 'zod'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingListItem } from './gen/types/ShoppingListItem'

const quantitySchema = z.number().nullable()

const needsSchema = z.array(z.object({ mealPlanEntryId: z.string(), quantity: z.number(), unitCode: z.string() }))

const statusBodySchema = z.object({ addedNeed: z.boolean(), changedAt: z.string(), needs: needsSchema, recipeNeeds: z.array(z.string()) })

const lineSchema = z.object({ ingredientId: z.string(), name: z.string(), unitCode: z.string().nullable() })

/** A change of the shopping list, with the request that sends it, dated when the user made it. */
const shoppingChangeSchema = z.discriminatedUnion('type', [
  z.object({
    body: z.object({ changedAt: z.string(), quantity: quantitySchema, unitCode: z.string().nullable() }),
    ingredient: z.object({ id: z.string(), name: z.string(), aisleCode: z.string() }),
    type: z.literal('add'),
  }),
  z.object({ body: statusBodySchema.extend({ checked: z.boolean() }), line: lineSchema, type: z.literal('check') }),
  z.object({ body: statusBodySchema.extend({ removed: z.boolean() }), line: lineSchema, type: z.literal('remove') }),
  z.object({
    body: z.object({
      changedAt: z.string(),
      items: z.array(z.object({
        ingredientId: z.string(),
        stockItemId: z.string(),
        addedNeed: z.boolean(),
        locationCode: z.string(),
        needs: needsSchema,
        quantity: quantitySchema,
        recipeNeeds: z.array(z.string()),
        unitCode: z.string().nullable(),
      })),
    }),
    lines: z.array(lineSchema),
    type: z.literal('putAway'),
  }),
])

type Addition = Extract<ShoppingChange, { type: 'add'; }>
type ShoppingChange = z.output<typeof shoppingChangeSchema>

/** A line of the list as a change names it: one per ingredient and unit. */
type ShoppingLine = z.output<typeof lineSchema>

/** A line of the list, hidden rather than dropped: undoing its removal shows it again. */
type ShownLine = { isHidden: boolean; item: ShoppingListItem; }

/** An added ingredient joins its line, which only the API can total when meals need it too, or gets a line in its aisle. */
const addToLines = (lines: ShownLine[], { body, ingredient }: Addition): ShownLine[] => {
  const added = { quantity: body.quantity, unitCode: body.unitCode }
  const ownLines = lines.filter(({ isHidden, item: { ingredientId } }) => {
    return !isHidden && ingredientId === ingredient.id
  })
  const line = ownLines.find(({ item: { added: byHand } }) => {
    return byHand !== null
  }) ?? ownLines.at(0)

  if (line === undefined) {
    return insertLine(lines, {
      ...added,
      ingredientId: ingredient.id,
      name: ingredient.name,
      added,
      aisleCode: ingredient.aisleCode,
      needs: [],
      recipeNeeds: [],
      status: 'TO_BUY',
    })
  }

  const { item } = line
  const isAddedOnly = item.needs.length === 0 && item.recipeNeeds.length === 0
  const changed: ShoppingListItem = { ...item, ...(isAddedOnly && added), added, status: item.added === null ? 'TO_BUY' : item.status }

  return lines.map((shown) => {
    return shown === line ? { isHidden: false, item: changed } : shown
  })
}

const applyChange = (lines: ShownLine[], change: ShoppingChange): ShownLine[] => {
  switch (change.type) {
    case 'add': {
      return addToLines(lines, change)
    }

    case 'check': {
      return editLines(lines, [change.line], ({ isHidden, item }) => {
        return { isHidden, item: { ...item, status: change.body.checked ? 'CHECKED' : 'TO_BUY' } }
      })
    }

    case 'putAway': {
      return editLines(lines, change.lines, hide)
    }

    case 'remove': {
      return editLines(lines, [change.line], ({ item }) => {
        return { isHidden: change.body.removed, item }
      })
    }
  }
}

/** The list once `changes` are made, in their order. Making again a change the list already has leaves it as it is. */
const applyShoppingChanges = (list: ShoppingList, changes: ShoppingChange[]): ShoppingList => {
  if (changes.length === 0) {
    return list
  }

  const lines = changes.reduce((changed, change) => {
    return applyChange(changed, change)
  }, list.items.map((item): ShownLine => {
    return { isHidden: false, item }
  }))
  const items = lines.flatMap(({ isHidden, item }) => {
    return isHidden ? [] : [item]
  })

  return {
    items,
    stocked: list.stocked.filter(({ ingredientId }) => {
      return items.every((item) => {
        return item.ingredientId !== ingredientId
      })
    }),
  }
}

/** The names of the items `change` is about. */
const changedNames = (change: ShoppingChange) => {
  if (change.type === 'add') {
    return [change.ingredient.name]
  }

  const lines = change.type === 'putAway' ? change.lines : [change.line]

  return lines.map(({ name }) => {
    return name
  })
}

const editLines = (lines: ShownLine[], targets: ShoppingLine[], edit: (line: ShownLine) => ShownLine) => {
  return lines.map((line) => {
    const isTarget = targets.some(({ ingredientId, unitCode }) => {
      return line.item.ingredientId === ingredientId && line.item.unitCode === unitCode
    })

    return isTarget ? edit(line) : line
  })
}

const hide = ({ item }: ShownLine): ShownLine => {
  return { isHidden: true, item }
}

/** Puts a line in its aisle by name, as the API orders them. */
const insertLine = (lines: ShownLine[], item: ShoppingListItem): ShownLine[] => {
  const next = lines.findIndex((line) => {
    return line.item.aisleCode === item.aisleCode && line.item.name.localeCompare(item.name) > 0
  })

  const position = next === -1 ? lines.length : next

  return [...lines.slice(0, position), { isHidden: false, item }, ...lines.slice(position)]
}

export { applyShoppingChanges, changedNames, shoppingChangeSchema }
export type { ShoppingChange, ShoppingLine }

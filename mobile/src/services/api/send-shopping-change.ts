import { putAwayShopping } from './gen/clients/putAwayShopping'
import { setShoppingItemAdded } from './gen/clients/setShoppingItemAdded'
import { setShoppingItemChecked } from './gen/clients/setShoppingItemChecked'
import { setShoppingItemRemoved } from './gen/clients/setShoppingItemRemoved'

import type { ShoppingChange } from './shopping-change'

export const sendShoppingChange = async (change: ShoppingChange) => {
  switch (change.type) {
    case 'add': {
      return setShoppingItemAdded({ body: change.body, path: { ingredientId: change.ingredient.id } }).unwrap()
    }

    case 'check': {
      return setShoppingItemChecked({ body: change.body, path: { ingredientId: change.line.ingredientId } }).unwrap()
    }

    case 'putAway': {
      return putAwayShopping({ body: change.body }).unwrap()
    }

    case 'remove': {
      return setShoppingItemRemoved({ body: change.body, path: { ingredientId: change.line.ingredientId } }).unwrap()
    }
  }
}

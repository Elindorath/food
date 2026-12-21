import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { IngredientList } from './ingredient-list'

describe(IngredientList, () => {
  it('should render one row per ingredient', async () => {
    expect.assertions(2)

    await render(
      <IngredientList
        ingredients={
          [
            { name: 'Farine', quantity: 250, unit: 'g' },
            { name: 'Lait', quantity: 50, unit: 'cl' },
          ]
        }
      />,
    )

    expect(screen.getByText('Farine')).toBeOnTheScreen()
    expect(screen.getByText('Lait')).toBeOnTheScreen()
  })
})

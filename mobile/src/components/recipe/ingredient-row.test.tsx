import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { IngredientRow } from './ingredient-row'

describe(IngredientRow, () => {
  it('should render the name, quantity and unit', async () => {
    expect.assertions(3)

    await render(<IngredientRow name="Farine" quantity={250} unit="g" />)

    expect(screen.getByText('Farine')).toBeOnTheScreen()
    expect(screen.getByText('250')).toBeOnTheScreen()
    expect(screen.getByText('g')).toBeOnTheScreen()
  })
})

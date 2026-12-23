import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { AvoidedIngredientsBanner } from './avoided-ingredients-banner'

describe(AvoidedIngredientsBanner, () => {
  it.for([
    { message: 'Beurre, exclu de vos préférences.', names: ['Beurre'] },
    { message: 'Beurre, lait et crème fraîche, exclus de vos préférences.', names: ['Beurre', 'Lait', 'Crème fraîche'] },
  ])('should name $names', async ({ message, names }) => {
    expect.assertions(2)

    await render(<AvoidedIngredientsBanner names={names} />)

    expect(screen.getByText('Contient un ingrédient à éviter')).toBeOnTheScreen()
    expect(screen.getByText(message)).toBeOnTheScreen()
  })

  it('should show nothing without an ingredient to avoid', async () => {
    expect.assertions(1)

    await render(<AvoidedIngredientsBanner names={[]} />)

    expect(screen.queryByText('Contient un ingrédient à éviter')).toBeNull()
  })
})

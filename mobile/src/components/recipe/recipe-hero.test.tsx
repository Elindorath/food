import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { RecipeHero } from './recipe-hero'

describe(RecipeHero, () => {
  it('should lay the categories and rating over the photo', async () => {
    expect.assertions(2)

    await render(
      <RecipeHero categories={['Dessert']} imageUrl="https://example.com/cookies.jpg" rating={4.8} title="Cookies" />,
    )

    expect(screen.getByText('Dessert')).toBeOnTheScreen()
    expect(screen.getByText('4,8')).toBeOnTheScreen()
  })
})

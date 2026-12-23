import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { RecipeHero } from './recipe-hero'

const spinners = () => {
  return screen.container.queryAll(({ type }) => {
    return type === 'ActivityIndicatorView'
  })
}

describe(RecipeHero, () => {
  it('should lay the dish type and rating over the photo', async () => {
    expect.assertions(2)

    await render(
      <RecipeHero dishType="Dessert" imageUrl="https://example.com/cookies.jpg" rating={4.8} title="Cookies" />,
    )

    expect(screen.getByText('Dessert')).toBeOnTheScreen()
    expect(screen.getByText('4,8')).toBeOnTheScreen()
  })

  it('should show the photo without a spinner when it was already loaded', async () => {
    expect.assertions(3)

    const onPhotoLoad = vi.fn<() => void>()

    await render(<RecipeHero imageUrl="https://example.com/cookies.jpg" onPhotoLoad={onPhotoLoad} title="Cookies" />)

    expect(spinners()).toHaveLength(1)

    // The order of React Native for an image already loaded when the view mounts
    await fireEvent(screen.getByLabelText('Cookies'), 'load')
    await fireEvent(screen.getByLabelText('Cookies'), 'loadStart')

    expect(spinners()).toHaveLength(0)
    expect(onPhotoLoad).toHaveBeenCalledExactlyOnceWith()
  })
})

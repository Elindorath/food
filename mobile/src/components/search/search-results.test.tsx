import { describe, expect, it, vi } from 'vitest'

import { fireEvent, render, screen } from '@/test-utilities'

import { SearchResults } from './search-results'

import type { SearchSort } from './search-results'

describe(SearchResults, () => {
  it('should show the number of matches and the current order', async () => {
    expect.assertions(2)

    await render(<SearchResults results={[{ id: 'r1', title: 'Crêpes' }]} sort="RATING" total={12} />)

    expect(screen.getByText('12 recettes')).toBeOnTheScreen()
    expect(screen.getByLabelText('Trier par Mieux notées')).toBeOnTheScreen()
  })

  it('should pass the order chosen in the sort sheet', async () => {
    expect.assertions(1)

    const onSortChange = vi.fn<(sort: SearchSort) => void>()

    await render(<SearchResults onSortChange={onSortChange} results={[{ id: 'r1', title: 'Crêpes' }]} sort="RELEVANCE" total={1} />)
    await fireEvent.press(screen.getByLabelText('Trier par Pertinence'))
    await fireEvent.press(screen.getByText('Plus rapides'))

    expect(onSortChange).toHaveBeenCalledExactlyOnceWith('DURATION')
  })
})

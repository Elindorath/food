import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { StepList } from './step-list'

describe(StepList, () => {
  it('should number the steps from their position unless given a number', async () => {
    expect.assertions(2)

    await render(<StepList steps={[{ instruction: 'Mélanger' }, { instruction: 'Cuire', stepNumber: 5 }]} />)

    expect(screen.getByText('1')).toBeOnTheScreen()
    expect(screen.getByText('5')).toBeOnTheScreen()
  })
})

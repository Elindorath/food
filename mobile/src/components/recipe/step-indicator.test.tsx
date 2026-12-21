import { describe, expect, it } from 'vitest'

import { render, screen } from '@/test-utilities'

import { StepIndicator } from './step-indicator'

describe(StepIndicator, () => {
  it('should render the number, instruction and duration', async () => {
    expect.assertions(3)

    await render(<StepIndicator duration={5} instruction="Mélanger" stepNumber={2} />)

    expect(screen.getByText('2')).toBeOnTheScreen()
    expect(screen.getByText('Mélanger')).toBeOnTheScreen()
    expect(screen.getByText('5 min')).toBeOnTheScreen()
  })
})

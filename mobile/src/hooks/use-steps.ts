import { useState } from 'react'

/** The step of a sheet whose options open in place of its main content. */
export const useSteps = <Step extends string>(main: Step) => {
  const [step, setStep] = useState(main)

  return {
    goTo: setStep,
    step,
    back: () => {
      setStep(main)
    },
  }
}

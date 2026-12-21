const FRACTIONAL_SECOND_DIGITS = 3

/** The current instant as the API accepts it: UTC, always with milliseconds. */
export const apiNow = () => {
  return Temporal.Now.instant().toString({ fractionalSecondDigits: FRACTIONAL_SECOND_DIGITS })
}

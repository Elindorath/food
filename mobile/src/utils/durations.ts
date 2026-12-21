const HOURS_PER_DAY = 24
const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR
const SECONDS_PER_MINUTE = 60

// The ISO 8601 durations of the API: days and times, without years, months or weeks.
// eslint-disable-next-line sonarjs/regex-complexity -- Follows the ISO 8601 duration grammar
const DURATION_PATTERN = /^P(?:(?<days>\d+)D)?(?:T(?:(?<hours>\d+)H)?(?:(?<minutes>\d+)M)?(?:(?<seconds>\d+(?:\.\d+)?)S)?)?$/u

/**
 * @returns the duration rounded to the minute, e.g. 90 for "PT1H30M"; `undefined` for another form.
 */
function isoDurationToMinutes(duration: string): number | undefined {
  const groups = DURATION_PATTERN.exec(duration)?.groups

  if (groups === undefined || duration === 'P' || duration.endsWith('T')) {
    return undefined
  }

  const { days = '0', hours = '0', minutes = '0', seconds = '0' } = groups

  return Math.round((Number(days) * MINUTES_PER_DAY) + (Number(hours) * MINUTES_PER_HOUR) + Number(minutes) + (Number(seconds) / SECONDS_PER_MINUTE))
}

/**
 * @returns the ISO 8601 duration of a number of minutes, e.g. "PT90M"; `undefined` for no time.
 */
function minutesToIsoDuration(minutes: number | undefined): string | undefined {
  return (minutes === undefined || minutes <= 0) ? undefined : `PT${String(minutes)}M`
}

export { isoDurationToMinutes, MINUTES_PER_HOUR, minutesToIsoDuration }

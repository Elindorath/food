const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 1_440
const SECONDS_PER_MINUTE = 60

const durationPattern = /^P(?:(?<days>\d+)D)?(?:T(?:(?<hours>\d+)H)?(?:(?<minutes>\d+)M)?(?:(?<seconds>[\d.]+)S)?)?$/u

/** The ISO 8601 duration of a number of minutes; `null` for none. */
const toDuration = (minutes: number | null) => {
  return (minutes === null || minutes === 0) ? null : `PT${minutes}M`
}

/** The minutes of an ISO 8601 duration of the API, `PT1H30M`; none for `null`. */
const toMinutes = (duration: string | null) => {
  const { days = '0', hours = '0', minutes = '0', seconds = '0' } = durationPattern.exec(duration ?? '')?.groups ?? {}

  return (Number(days) * MINUTES_PER_DAY) + (Number(hours) * MINUTES_PER_HOUR) + Number(minutes) + (Number(seconds) / SECONDS_PER_MINUTE)
}

export { toDuration, toMinutes }

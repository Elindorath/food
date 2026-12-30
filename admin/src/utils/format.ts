const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' })
const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
const numberFormat = new Intl.NumberFormat('fr-FR')

const formatDate = (instant: string) => {
  return dateFormat.format(toTimestamp(instant))
}

const formatDateTime = (instant: string) => {
  return dateTimeFormat.format(toTimestamp(instant))
}

const formatNumber = (value: number | null) => {
  return value === null ? '—' : numberFormat.format(value)
}

/** The milliseconds of an instant of the API, in ISO 8601. */
const toTimestamp = (instant: string) => {
  // eslint-disable-next-line unicorn/prefer-temporal -- Safari has no `Temporal`
  return Date.parse(instant)
}

export { formatDate, formatDateTime, formatNumber }

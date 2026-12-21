// A client time is capped at the server's: a clock ahead cannot win for good.
const capped = (instant: Temporal.Instant) => {
  const serverNow = Temporal.Now.instant()

  return Temporal.Instant.compare(instant, serverNow) > 0 ? serverNow : instant
}

export { capped }

/** The number typed, with a decimal comma or point: null when the field is empty, `NaN` when it is not a number. */
const parseNumberText = (text: string) => {
  const trimmed = text.trim().replace(',', '.')

  return trimmed === '' ? null : Number(trimmed)
}

/** The text of a field for `value`, with a decimal comma; empty when it is unknown. */
const toNumberText = (value: number | null) => {
  return value === null ? '' : String(value).replace('.', ',')
}

export { parseNumberText, toNumberText }

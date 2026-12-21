import { decimalSchema } from './decimal-schema.ts'

// Rounded to the two decimals of quantity columns, then still positive.
const quantitySchema = decimalSchema({ precision: 10, scale: 2 }).refine((quantity) => {
  return quantity.isGreaterThan(0)
}, 'Quantity must be greater than 0')

export { quantitySchema }

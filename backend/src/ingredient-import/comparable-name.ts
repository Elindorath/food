// `lower(unaccent(name))`, near enough: how `POST /ingredients` compares the names.
const comparableName = (name: string) => {
  return name.normalize('NFD').replaceAll(/\p{Mn}/gu, '')
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .replaceAll('’', '\'')
}

export { comparableName }

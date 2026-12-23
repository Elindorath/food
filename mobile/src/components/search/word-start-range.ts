// Letters PostgreSQL's `unaccent` turns into two, as the API compares them.
const LIGATURES: { [letter: string]: string; } = { æ: 'ae', œ: 'oe', ß: 'ss' }

const WORD_CHARACTER = /[\p{L}\p{N}_]/u

/** The part of a label to show in bold: from `start` to `end`, excluded, in UTF-16 units. */
export type TextRange = {
  end: number;
  start: number;
}

/**
 * Where a word of `label` starts with `text`, case and accents ignored as the API does; `undefined` when none does or
 * `text` is blank.
 */
export const wordStartRange = (label: string, text: string): TextRange | undefined => {
  const searched = fold(text.trim()).folded

  if (searched === '') {
    return undefined
  }

  const { folded, origins } = fold(label)

  for (let index = folded.indexOf(searched); index !== -1; index = folded.indexOf(searched, index + 1)) {
    if (index === 0 || !WORD_CHARACTER.test(folded.charAt(index - 1))) {
      return { end: (origins[index + searched.length - 1] ?? 0) + 1, start: origins[index] ?? 0 }
    }
  }

  return undefined
}

// `text` in lower case and without accents, with the index in `text` each of its characters comes from.
const fold = (text: string) => {
  const characters: string[] = []
  const origins: number[] = []

  for (let index = 0; index < text.length; index += 1) {
    const lower = text.charAt(index).toLocaleLowerCase()
    const folded = LIGATURES[lower] ?? lower.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '')

    for (const character of folded) {
      characters.push(character)
      origins.push(index)
    }
  }

  return { folded: characters.join(''), origins }
}

export default {
  import: ['@cspell/dict-fr-fr/cspell-ext.json'],
  overrides: [
    {
      // The administration site is in French
      filename: 'admin/**',
      language: 'en,fr',
    },
    {
      // The app writes its messages in French, Lingui's source locale
      filename: 'mobile/**',
      language: 'en,fr',
    },
    {
      // The stories show the app's French content, and placeholder text
      dictionaries: ['lorem-ipsum'],
      filename: 'design-system/**',
      language: 'en,fr',
    },
  ],
  words: [
    // Food domain
    'pescatarian',
    'pescétarien',
    // Key of « Tomates séchées » in the design-system stories
    'sechees',
    // Design-system size
    'xlarge',
    // PostgreSQL functions, types, fields and format patterns
    'currval',
    'daterange',
    'FXDD',
    'IDDD',
    'isodow',
    'isoyear',
    'IYYY',
    'leakproof',
    'ltree',
    'multirange',
    'nextval',
    'pkey',
    'plainto',
    'plpgsql',
    'postgis',
    'regclass',
    'seqscan',
    'trgm',
    'tsrange',
    'tstzrange',
    'unaccent',
    'uuidv',
    // TypeScript's type variance
    'bivariant',
    'bivariantly',
    // typescript-eslint's `TSESTree`
    'quasis',
    'TSES',
    // Libraries, and their names
    'autodocs',
    'libvips',
    'gorhom',
    'kubb',
    'lingui',
    'longpress',
    'MMKV',
    'Schedulable',
    'sonarjs',
    'unistyles',
    'worklets',
    // English words missing from the dictionary
    'deferrabilities',
    'deferrability',
    'endonym',
    'parameterless',
    'pressable',
    'Submittables',
    'unstock',
    'volatilities',
    // French words missing from the dictionary
    'replanifier',
  ],
}

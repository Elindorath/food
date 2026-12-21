import { requireQuotedSqlIdentifiers } from './require-quoted-sql-identifiers.ts'
import { runRule } from './rule-tester.ts'

const identifier = { helper: 'quoteIdentifier' }
const literal = { helper: 'quoteLiteral' }

runRule('require-quoted-sql-identifiers', requireQuotedSqlIdentifiers, {
  invalid: [
    {
      code: "import { pgFunction, quoteIdentifier } from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.\"${name}\" IS DISTINCT FROM NEW.\"${name}\"`",
      errors: [
        {
          messageId: 'identifier',
          suggestions: [
            {
              messageId: 'quote',
              data: identifier,
              output:
                "import { pgFunction, quoteIdentifier } from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.${quoteIdentifier(name)} IS DISTINCT FROM NEW.\"${name}\"`",
            },
          ],
        },
        {
          messageId: 'identifier',
          suggestions: [
            {
              messageId: 'quote',
              data: identifier,
              output:
                "import { pgFunction, quoteIdentifier } from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.\"${name}\" IS DISTINCT FROM NEW.${quoteIdentifier(name)}`",
            },
          ],
        },
      ],
    },
    {
      code: "import { pgFunction } from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.\"${name}\"`",
      errors: [
        {
          messageId: 'identifier',
          suggestions: [
            {
              messageId: 'quote',
              data: identifier,
              output:
                "import { pgFunction, quoteIdentifier } from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.${quoteIdentifier(name)}`",
            },
          ],
        },
      ],
    },
    {
      code: "import { sql } from 'drizzle-orm'\nconst value = 'a'\nexport const text = `SELECT '${value}'`\nexport { sql }",
      errors: [
        {
          messageId: 'literal',
          suggestions: [
            {
              messageId: 'quote',
              data: literal,
              output:
                "import { sql } from 'drizzle-orm'\nimport { quoteLiteral } from 'drizzle-pg-extended'\nconst value = 'a'\nexport const text = `SELECT ${quoteLiteral(value)}`\nexport { sql }",
            },
          ],
        },
      ],
    },
    {
      code: "const value = 'a'\nexport const text = `SELECT '${value}'`",
      errors: [
        {
          messageId: 'literal',
          suggestions: [
            {
              messageId: 'quote',
              data: literal,
              output: "import { quoteLiteral } from 'drizzle-pg-extended'\n\nconst value = 'a'\nexport const text = `SELECT ${quoteLiteral(value)}`",
            },
          ],
        },
      ],
    },
    {
      code: "import { quoteLiteral as literal } from 'drizzle-pg-extended'\nconst value = 'a'\nexport const text = `SELECT '${value}'`",
      errors: [
        {
          messageId: 'literal',
          suggestions: [
            {
              messageId: 'quote',
              data: literal,
              output: "import { quoteLiteral as literal } from 'drizzle-pg-extended'\nconst value = 'a'\nexport const text = `SELECT ${literal(value)}`",
            },
          ],
        },
      ],
    },
    {
      code: "import * as extended from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.\"${name}\"`\nexport { extended }",
      errors: [
        {
          messageId: 'identifier',
          suggestions: [
            {
              messageId: 'quote',
              data: identifier,
              output:
                "import * as extended from 'drizzle-pg-extended'\nconst name = 'a'\nexport const text = `OLD.${extended.quoteIdentifier(name)}`\nexport { extended }",
            },
          ],
        },
      ],
    },
  ],
  valid: [
    'const name = "a"; export const text = `OLD.${name}`',
    "import { quoteIdentifier } from 'drizzle-pg-extended'; const name = 'a'; export const text = `OLD.${quoteIdentifier(name)}`",
    // Quotes in a message only set the value apart.
    'const value = "a"; throw new RangeError(`Range "${value}" is not half-open`)',
    "import { sql } from 'drizzle-orm'; const name = 'a'; export const text = sql`OLD.\"${name}\"`",
    // Neither quote surrounds a single expression.
    'const a = "a"; const b = "b"; export const text = `"${a}${b}"`',
  ],
})

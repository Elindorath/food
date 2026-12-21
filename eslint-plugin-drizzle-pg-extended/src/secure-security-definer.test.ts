import { runRule } from './rule-tester.ts'
import { secureSecurityDefiner } from './secure-security-definer.ts'

const header = "import { pgFunction } from 'drizzle-pg-extended'\n"

function definition(options: string) {
  return `${header}export const f = pgFunction('f', { returns: 'trigger', language: 'plpgsql', body: '', ${options} })`
}

runRule('secure-security-definer', secureSecurityDefiner, {
  invalid: [
    {
      code: definition("security: 'definer'"),
      errors: [{ messageId: 'missingSearchPath' }, { messageId: 'missingExecute' }],
    },
    {
      code: definition("security: 'definer', set: { work_mem: '64MB' }, execute: ['app']"),
      errors: [{ messageId: 'missingSearchPath' }],
    },
    {
      code: "import { pgFunction as fn } from 'drizzle-pg-extended'\nexport const f = fn('f', { returns: 'trigger', language: 'plpgsql', body: '', security: 'definer', set: { search_path: 'public' } })",
      errors: [{ messageId: 'missingExecute' }],
    },
    {
      code: "import * as extended from 'drizzle-pg-extended'\nexport const f = extended.pgFunction('f', { returns: 'trigger', language: 'plpgsql', body: '', security: 'definer', execute: [] })",
      errors: [{ messageId: 'missingSearchPath' }],
    },
  ],
  valid: [
    definition("security: 'definer', set: { search_path: ['public', 'pg_temp'] }, execute: []"),
    definition("security: 'invoker'"),
    definition(''),
    // What a spread or a variable holds is not known.
    `${header}const common = { execute: [] }\n${definition("...common, security: 'definer', set: { search_path: 'public' }").replace(header, '')}`,
    `${header}const settings = { search_path: 'public' }\n${definition("security: 'definer', set: settings, execute: []").replace(header, '')}`,
    // Not the pgFunction of the library.
    "function pgFunction(name: string, options: object) { return { name, options } }\nexport const f = pgFunction('f', { security: 'definer' })",
  ],
})

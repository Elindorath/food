import path from 'node:path'

import parser from '@typescript-eslint/parser'
import { RuleTester } from 'eslint'
import { describe, it } from 'vitest'

import type { TSESLint } from '@typescript-eslint/utils'
import type { Rule } from 'eslint'

const { only: itOnly } = it

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = itOnly

const fixtures = path.join(import.meta.dirname, 'fixtures')

const ruleTester = new RuleTester({
  languageOptions: { parser, parserOptions: { projectService: true, tsconfigRootDir: fixtures } },
})

type Message = { messageId: string; data?: { [key: string]: string; }; }

type Tests = {
  invalid: Array<{
    code: string;
    errors: Array<Message & { suggestions?: Array<Message & { output: string; }>; }>;
    output?: string;
  }>;
  valid: string[];
}

// Lints each test as `fixtures/file.ts`, with the types of its project.
export function runRule(name: string, rule: TSESLint.RuleModule<string, readonly unknown[]>, { invalid, valid }: Tests) {
  const filename = path.join(fixtures, 'file.ts')

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- typescript-eslint types the context of its rules apart from ESLint's.
  ruleTester.run(name, rule as unknown as Rule.RuleModule, {
    invalid: invalid.map((test) => {
      return { ...test, filename, output: test.output ?? null }
    }),
    valid: valid.map((code) => {
      return { code, filename }
    }),
  })
}

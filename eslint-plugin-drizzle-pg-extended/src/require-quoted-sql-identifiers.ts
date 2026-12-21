import { AST_NODE_TYPES } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { importedName, LIBRARY } from './library-imports.ts'

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

const QUOTES = {
  '"': { messageId: 'identifier', helper: 'quoteIdentifier' },
  "'": { messageId: 'literal', helper: 'quoteLiteral' },
} as const

// A quote, then `${`: what stands before an expression written between quotes.
const QUOTE_AND_OPENING_LENGTH = 3

// How the file already calls `helper`: through a namespace import of the library, or a named import of it.
function existingCallee(libraryImports: readonly TSESTree.ImportDeclaration[], helper: string) {
  const specifiers = libraryImports.flatMap(({ specifiers: imported }) => {
    return imported
  })

  for (const specifier of specifiers) {
    if (specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier) {
      return `${specifier.local.name}.${helper}`
    }

    if (
      specifier.type === AST_NODE_TYPES.ImportSpecifier
      && specifier.importKind === 'value'
      && importedName(specifier) === helper
    ) {
      return specifier.local.name
    }
  }

  return undefined
}

// How the file calls `helper`, and the fix that imports it when the file does not.
function helperReference(sourceCode: Readonly<TSESLint.SourceCode>, fixer: TSESLint.RuleFixer, helper: string) {
  const declarations = sourceCode.ast.body.filter((statement): statement is TSESTree.ImportDeclaration => {
    return statement.type === AST_NODE_TYPES.ImportDeclaration
  })
  const libraryImports = declarations.filter(({ importKind, source }) => {
    return source.value === LIBRARY && importKind === 'value'
  })
  const callee = existingCallee(libraryImports, helper)

  if (callee !== undefined) {
    return { callee, fixes: [] }
  }

  const lastSpecifier = libraryImports
    .flatMap(({ specifiers }) => {
      return specifiers.filter((specifier) => {
        return specifier.type === AST_NODE_TYPES.ImportSpecifier
      })
    })
    .at(-1)

  const fix = lastSpecifier === undefined
    ? importFix(fixer, declarations.at(-1), helper)
    : fixer.insertTextAfter(lastSpecifier, `, ${helper}`)

  return { callee: helper, fixes: [fix] }
}

// The fix that imports `helper` after the last import of the file, or at its top.
function importFix(fixer: TSESLint.RuleFixer, lastDeclaration: TSESTree.ImportDeclaration | undefined, helper: string) {
  const importStatement = `import { ${helper} } from '${LIBRARY}'`

  return lastDeclaration === undefined
    ? fixer.insertTextBeforeRange([0, 0], `${importStatement}\n\n`)
    : fixer.insertTextAfter(lastDeclaration, `\n${importStatement}`)
}

// A template given to `new …Error()` or `…Error()` is a message, where quotes only set the value apart.
function isErrorMessage(node: TSESTree.TemplateLiteral) {
  const { parent } = node
  const isCall = parent.type === AST_NODE_TYPES.NewExpression || parent.type === AST_NODE_TYPES.CallExpression

  return (
    isCall
    && parent.callee.type === AST_NODE_TYPES.Identifier
    && parent.callee.name.endsWith('Error')
    && parent.arguments.includes(node)
  )
}

function isQuote(character: string | undefined): character is keyof typeof QUOTES {
  return character !== undefined && Object.hasOwn(QUOTES, character)
}

export const requireQuotedSqlIdentifiers = createRule({
  name: 'require-quoted-sql-identifiers',
  meta: {
    type: 'problem',
    docs: {
      description: 'require quoteIdentifier() and quoteLiteral() rather than quotes written around a value in SQL text',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-extended/docs/rules/require-quoted-sql-identifiers.md',
    },
    hasSuggestions: true,
    schema: [],
    messages: {
      identifier:
        'Quote this identifier with quoteIdentifier(): double quotes written around it leave the double quotes it holds unescaped.',
      literal: 'Quote this literal with quoteLiteral(): single quotes written around it leave the single quotes it holds unescaped.',
      quote: 'Quote it with {{ helper }}().',
    },
    languages: ['js/js'],
  },
  create(context) {
    const { sourceCode } = context
    const { text } = sourceCode

    return {
      TemplateLiteral(node) {
        if (node.parent.type === AST_NODE_TYPES.TaggedTemplateExpression || isErrorMessage(node)) {
          return
        }

        for (const [index, expression] of node.expressions.entries()) {
          // The element before an expression ends with `${`, the one after it starts with `}`.
          const opening = (node.quasis[index]?.range[1] ?? 0) - QUOTE_AND_OPENING_LENGTH
          const closing = (node.quasis[index + 1]?.range[0] ?? 0) + 1
          const quote = text[opening]

          if (isQuote(quote) && text[closing] === quote) {
            const { messageId, helper } = QUOTES[quote]

            context.report({
              messageId,
              node: expression,
              // A suggestion, not a fix: the expression may already escape its quotes.
              suggest: [
                {
                  messageId: 'quote',
                  data: { helper },
                  fix(fixer) {
                    const { callee, fixes } = helperReference(sourceCode, fixer, helper)

                    return [
                      ...fixes,
                      fixer.replaceTextRange([opening, closing + 1], `\${${callee}(${sourceCode.getText(expression)})}`),
                    ]
                  },
                },
              ],
            })
          }
        }
      },
    }
  },
})

import { AST_NODE_TYPES, ASTUtils as ASTUtilities, ESLintUtils as ESLintUtilities } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { isDrizzleMethod } from './declarations.ts'

import type { TSESTree } from '@typescript-eslint/utils'

type MessageId = 'delete' | 'update'

// Whether a call of the chain `call` starts calls `where()`: `db.update(t).set(s).where(c)`.
function hasWhereInChain(call: TSESTree.CallExpression): boolean {
  const { parent } = call

  if (
    parent.type !== AST_NODE_TYPES.MemberExpression
    || parent.object !== call
    || parent.parent.type !== AST_NODE_TYPES.CallExpression
  ) {
    return false
  }

  return ASTUtilities.getPropertyName(parent) === 'where' || hasWhereInChain(parent.parent)
}

export const requireWhere = createRule<[], MessageId>({
  name: 'require-where',
  meta: {
    type: 'problem',
    docs: {
      description: 'require `where()` on the updates and deletes of a Drizzle database or transaction',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/require-where.md',
    },
    schema: [],
    messages: {
      delete: '`delete()` without `where()` deletes every row of the table. Please add `where()`, or disable this rule with a description saying why every row goes.',
      update: '`update()` without `where()` updates every row of the table. Please add `where()`, or disable this rule with a description saying why every row changes.',
    },
    languages: ['js/js'],
  },
  create(context) {
    const services = ESLintUtilities.getParserServices(context)

    return {
      CallExpression(node) {
        if (node.callee.type !== AST_NODE_TYPES.MemberExpression) {
          return
        }

        const method = ASTUtilities.getPropertyName(node.callee)

        if ((method === 'update' || method === 'delete') && isDrizzleMethod(services, node.callee.property, ['db']) && !hasWhereInChain(node)) {
          context.report({ messageId: method, node })
        }
      },
    }
  },
})

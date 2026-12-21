import { AST_NODE_TYPES, ASTUtils as ASTUtilities, ESLintUtils as ESLintUtilities } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { isDrizzleMethod } from './declarations.ts'

export const noRelationalQueries = createRule<[], 'relationalQuery'>({
  name: 'no-relational-queries',
  meta: {
    type: 'problem',
    docs: {
      description: "disallow Drizzle's relational queries, which read numbers of relations through `JSON.parse`",
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/no-relational-queries.md',
    },
    schema: [],
    messages: {
      relationalQuery:
        "Drizzle's relational queries read nested relations with `JSON.parse`: a `numeric` or `bigint` of a relation loses the digits a `number` can't hold. Please use `scalarSubquery` with `jsonAgg`, or disable this rule with a description saying why the relations read are exact.",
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

        if ((method === 'findFirst' || method === 'findMany') && isDrizzleMethod(services, node.callee.property, ['query-builders/query'])) {
          context.report({ messageId: 'relationalQuery', node })
        }
      },
    }
  },
})

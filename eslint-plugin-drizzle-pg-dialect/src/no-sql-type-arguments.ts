import { ESLintUtils as ESLintUtilities } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { isDrizzleSql } from './declarations.ts'

export const noSqlTypeArguments = createRule<[], 'typeArguments'>({
  name: 'no-sql-type-arguments',
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow the type arguments of the `sql` tag of drizzle-orm, which type a result without decoding it',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/no-sql-type-arguments.md',
    },
    schema: [],
    messages: {
      typeArguments:
        'An `sql<T>` annotation types the result without decoding it: the driver returns raw values. Please use the helpers of drizzle-pg-dialect, or give the expression its decoder with `.mapWith()`.',
    },
    languages: ['js/js'],
  },
  create(context) {
    const services = ESLintUtilities.getParserServices(context)

    return {
      TaggedTemplateExpression(node) {
        if (node.typeArguments !== undefined && isDrizzleSql(services, node.tag)) {
          context.report({ messageId: 'typeArguments', node: node.typeArguments })
        }
      },
    }
  },
})

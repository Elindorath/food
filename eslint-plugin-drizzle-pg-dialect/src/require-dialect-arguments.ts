import { AST_NODE_TYPES, ASTUtils as ASTUtilities, ESLintUtils as ESLintUtilities } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { isDialectFunction, isDrizzleMethod } from './declarations.ts'

import type { ParserServicesWithTypeInformation, TSESTree } from '@typescript-eslint/utils'

type Expected = {
  readonly helper: Helper;
  // The argument the helper must give.
  readonly index: number;
  readonly module: string;
  // The modules of `drizzle-orm/pg-core` that declare the method, which leave out the methods of indexes.
  readonly modules: readonly string[];
}

type Helper = 'conflictDoNothing' | 'conflictUpdate' | 'groupKeys' | 'insertValues' | 'queryCondition' | 'sortKeys' | 'updateSet'

const JOINS = ['inner', 'left', 'right', 'full'].flatMap((kind) => {
  return [`${kind}Join`, `${kind}JoinLateral`]
})

// The modules of `drizzle-orm/pg-core` that declare the query builders
const BUILDERS = {
  delete: 'query-builders/delete',
  insert: 'query-builders/insert',
  select: 'query-builders/select',
  update: 'query-builders/update',
} as const

const CONDITION = { helper: 'queryCondition', module: 'query-condition/query-condition' } as const

const ROW_VALUES = { index: 0, module: 'row-values/row-values', modules: [BUILDERS.insert] } as const

const EXPECTED: ReadonlyMap<string, Expected> = new Map<string, Expected>([
  ['having', { index: 0, modules: [BUILDERS.select], ...CONDITION }],
  ['where', { index: 0, modules: [BUILDERS.select, BUILDERS.update, BUILDERS.delete], ...CONDITION }],
  ...JOINS.map((join): [string, Expected] => {
    return [join, { index: 1, modules: [BUILDERS.select, BUILDERS.update], ...CONDITION }]
  }),
  ['$count', { index: 1, modules: ['db'], ...CONDITION }],
  ['groupBy', { helper: 'groupKeys', index: 0, module: 'group-keys/group-keys', modules: [BUILDERS.select] }],
  ['onConflictDoNothing', { ...ROW_VALUES, helper: 'conflictDoNothing' }],
  ['onConflictDoUpdate', { ...ROW_VALUES, helper: 'conflictUpdate' }],
  ['orderBy', { helper: 'sortKeys', index: 0, module: 'asc-desc/asc-desc', modules: [BUILDERS.select] }],
  ['set', { ...ROW_VALUES, helper: 'updateSet', modules: [BUILDERS.update] }],
  ['values', { ...ROW_VALUES, helper: 'insertValues' }],
])

// Whether `argument` calls the helper of the dialect that `expected` names.
function isHelperCall(services: ParserServicesWithTypeInformation, argument: TSESTree.CallExpressionArgument, expected: Expected) {
  return argument.type === AST_NODE_TYPES.CallExpression && isDialectFunction(services, argument.callee, { name: expected.helper, module: expected.module })
}

export const requireDialectArguments = createRule<[], Helper>({
  name: 'require-dialect-arguments',
  meta: {
    type: 'problem',
    docs: {
      description: 'require the helpers of the dialect for the conditions, sort and group keys and row values of Drizzle queries',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-dialect/docs/rules/require-dialect-arguments.md',
    },
    schema: [],
    messages: {
      conflictDoNothing:
        '`onConflictDoNothing()` accepts any column as target and any SQL as condition, and leaves the condition out without a target. Please give it `conflictDoNothing()` of drizzle-pg-dialect/{{ module }}.',
      conflictUpdate:
        '`onConflictDoUpdate()` accepts any column as target, any SQL as conditions, and any SQL expression in `set`. Please give it `conflictUpdate()` of drizzle-pg-dialect/{{ module }}.',
      groupKeys: 'PostgreSQL groups by a parameter as by a constant, without error. Please give `groupBy()` `groupKeys()` of drizzle-pg-dialect/{{ module }}.',
      insertValues: '`values()` accepts any SQL expression, whatever the type of the column it sets. Please give it `insertValues()` of drizzle-pg-dialect/{{ module }}.',
      queryCondition: '`{{ method }}()` accepts any SQL as condition, whatever its type. Please give it `queryCondition()` of drizzle-pg-dialect/{{ module }}.',
      sortKeys: 'PostgreSQL sorts by a parameter as by a constant, without error. Please give `orderBy()` `sortKeys()` of drizzle-pg-dialect/{{ module }}.',
      updateSet:
        '`set()` accepts any SQL expression and any column, whatever the type of the column it sets. Please give it `updateSet()` of drizzle-pg-dialect/{{ module }}.',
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
        const expected = method === null ? undefined : EXPECTED.get(method)

        if (method === null || expected === undefined) {
          return
        }

        // Without the argument, the method adds no condition, or skips any conflict.
        const argument = node.arguments[expected.index]

        if (argument === undefined || !isDrizzleMethod(services, node.callee.property, expected.modules) || isHelperCall(services, argument, expected)) {
          return
        }

        context.report({ messageId: expected.helper, data: { method, module: expected.module }, node: argument })
      },
    }
  },
})

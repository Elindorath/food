import { AST_NODE_TYPES } from '@typescript-eslint/utils'

import { createRule } from './create-rule.ts'
import { isLibraryFunction } from './library-imports.ts'

import type { TSESTree } from '@typescript-eslint/utils'

function findProperty(object: TSESTree.ObjectExpression, key: string) {
  return object.properties.find(
    (property): property is TSESTree.ObjectExpression['properties'][number] & TSESTree.Property => {
      return property.type === AST_NODE_TYPES.Property && !property.computed && propertyKey(property) === key
    },
  )
}

// Whether the object has `key`. `undefined` when a spread may give it.
function hasProperty(object: TSESTree.ObjectExpression, key: string) {
  if (findProperty(object, key) !== undefined) {
    return true
  }

  return object.properties.some(({ type }) => {
    return type === AST_NODE_TYPES.SpreadElement
  })
    ? undefined
    : false
}

function propertyKey({ key }: TSESTree.PropertyComputedName | TSESTree.PropertyNonComputedName) {
  if (key.type === AST_NODE_TYPES.Identifier) {
    return key.name
  }

  return key.type === AST_NODE_TYPES.Literal ? String(key.value) : undefined
}

// Whether the options set a search_path. `undefined` when a spread may.
function setsSearchPath(options: TSESTree.ObjectExpression) {
  const set = findProperty(options, 'set')

  // What a variable holds is not known.
  return set === undefined
    ? hasProperty(options, 'set')
    : (set.value.type !== AST_NODE_TYPES.ObjectExpression || hasProperty(set.value, 'search_path'))
}

export const secureSecurityDefiner = createRule({
  name: 'secure-security-definer',
  meta: {
    type: 'problem',
    docs: {
      description: 'require a search_path and the roles that may execute it on a security definer pgFunction',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-extended/docs/rules/secure-security-definer.md',
    },
    schema: [],
    messages: {
      missingExecute:
        'A security definer function runs with the privileges of its owner: list the roles that may call it in `execute`, else PUBLIC keeps EXECUTE.',
      missingSearchPath:
        'A security definer function runs with the privileges of its owner: set its search_path, as in `set: { search_path: [\'public\', \'pg_temp\'] }`, so that a caller cannot put objects of its own before those the function names.',
    },
    languages: ['js/js'],
  },
  create(context) {
    return {
      CallExpression(node) {
        const [, options] = node.arguments

        if (options?.type !== AST_NODE_TYPES.ObjectExpression || !isLibraryFunction(node.callee, 'pgFunction', context)) {
          return
        }

        const security = findProperty(options, 'security')

        if (security?.value.type !== AST_NODE_TYPES.Literal || security.value.value !== 'definer') {
          return
        }

        if (setsSearchPath(options) === false) {
          context.report({ messageId: 'missingSearchPath', node: security })
        }

        if (hasProperty(options, 'execute') === false) {
          context.report({ messageId: 'missingExecute', node: security })
        }
      },
    }
  },
})

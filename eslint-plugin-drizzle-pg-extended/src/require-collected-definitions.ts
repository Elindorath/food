import { AST_NODE_TYPES, ASTUtils as ASTUtilities, ESLintUtils as ESLintUtilities } from '@typescript-eslint/utils'
import ts from 'typescript'

import { createRule } from './create-rule.ts'

import type { ParserServicesWithTypeInformation, TSESLint, TSESTree } from '@typescript-eslint/utils'

// A definition held by a value, one level deeper for each array or object around it.
type Held = { readonly depth: number; readonly kind: Kind; }

type Kind = typeof KINDS[number]

// The property each kind of definition is branded with, keyed by the symbol its module registers (`PG_TRIGGER`, …).
const BRAND = /^__@PG_(?<kind>EXTENSION|FUNCTION|TRIGGER)@\d+$/u

const KINDS = ['extension', 'function', 'trigger'] as const

// Beyond it, a value is not searched for definitions.
const MAX_DEPTH = 5

// The definitions `collectSqlObjects` reads from the exports and the items of exported arrays and objects.
const COLLECTED_DEPTH = 1

// What checking a schema file needs: the context of the rule, and the types of its program.
type Analysis = {
  readonly checker: ts.TypeChecker;
  readonly context: Readonly<TSESLint.RuleContext<MessageId, readonly unknown[]>>;
  readonly services: ParserServicesWithTypeInformation;
}

// The analysis of the variables of one declaration, with whether the file exports each name.
type DeclarationCheck = Analysis & { readonly isExported: (name: string) => boolean; }

type MessageId = 'discarded' | 'leftOut' | 'nestedTooDeep' | 'notExported'

function brandOf(type: ts.Type): Kind | undefined {
  for (const property of type.getProperties()) {
    const brand = BRAND.exec(String(property.escapedName))?.groups?.kind?.toLowerCase()
    const kind = KINDS.find((candidate) => {
      return candidate === brand
    })

    if (kind !== undefined) {
      return kind
    }
  }

  return undefined
}

function checkArrayPattern(check: DeclarationCheck, pattern: TSESTree.ArrayPattern, type: ts.Type) {
  const { checker } = check
  const items = (checker.isTupleType(type) && isTypeReference(type)) ? checker.getTypeArguments(type) : undefined

  const itemType = (index: number) => {
    return items?.[index] ?? type.getNumberIndexType() ?? type
  }

  for (const [index, element] of pattern.elements.entries()) {
    if (element === null) {
      checkLeftOut(check, pattern, { item: `element ${index}`, type: items?.[index] })
    } else {
      checkPattern(check, element, itemType(index))
    }
  }

  // A rest element holds every item after the others.
  const leftOut = pattern.elements.some((element) => {
    return element?.type === AST_NODE_TYPES.RestElement
  })
    ? []
    : (items ?? []).slice(pattern.elements.length)

  for (const [offset, item] of leftOut.entries()) {
    checkLeftOut(check, pattern, { item: `element ${pattern.elements.length + offset}`, type: item })
  }
}

function checkBinding(check: DeclarationCheck, identifier: TSESTree.Identifier) {
  const isExported = check.isExported(identifier.name)
  const held = definitionsOf(check, identifier)
  const isReported = isExported
    ? held.some((definition) => {
        return !isCollected(definition)
      })
    : (held.some((definition) => {
        return requiresExport(definition)
      }) && !isRead(check.context.sourceCode, identifier))

  if (isReported) {
    check.context.report({ messageId: isExported ? 'nestedTooDeep' : 'notExported', data: { name: identifier.name }, node: identifier })
  }
}

function checkDeclaration(check: DeclarationCheck, { declarations }: TSESTree.VariableDeclaration) {
  for (const { id, init } of declarations) {
    checkPattern(check, id, check.services.getTypeAtLocation(init ?? id))
  }
}

// Reports `pattern` when the item it leaves out holds a pgExtension or pgTrigger definition.
function checkLeftOut({ checker, context }: Analysis, pattern: TSESTree.Node, { item, type }: { item: string; type: ts.Type | undefined; }) {
  if (type !== undefined && heldDefinitions(checker, type).some((definition) => {
    return requiresExport(definition)
  })) {
    context.report({ messageId: 'leftOut', data: { item }, node: pattern })
  }
}

function checkObjectPattern(check: DeclarationCheck, pattern: TSESTree.ObjectPattern, type: ts.Type) {
  const keys = pattern.properties.map((property) => {
    return property.type === AST_NODE_TYPES.Property ? propertyKey(property) : undefined
  })

  for (const [index, property] of pattern.properties.entries()) {
    const key = keys[index]
    const symbol = key === undefined ? undefined : type.getProperty(key)

    checkPattern(
      check,
      property.type === AST_NODE_TYPES.Property ? property.value : property.argument,
      symbol === undefined ? type : check.checker.getTypeOfSymbol(symbol),
    )
  }

  // A rest element or a computed key may hold any property.
  if (keys.includes(undefined)) {
    return
  }

  for (const property of type.getProperties()) {
    if (!keys.includes(property.name)) {
      checkLeftOut(check, pattern, { item: `property ${property.name}`, type: check.checker.getTypeOfSymbol(property) })
    }
  }
}

function checkPattern(check: DeclarationCheck, pattern: TSESTree.Node, type: ts.Type) {
  switch (pattern.type) {
    case AST_NODE_TYPES.ArrayPattern: {
      checkArrayPattern(check, pattern, type)

      break
    }
    case AST_NODE_TYPES.AssignmentPattern:
    case AST_NODE_TYPES.RestElement: {
      checkPattern(check, pattern.type === AST_NODE_TYPES.AssignmentPattern ? pattern.left : pattern.argument, type)

      break
    }
    case AST_NODE_TYPES.Identifier: {
      checkBinding(check, pattern)

      break
    }
    case AST_NODE_TYPES.ObjectPattern: {
      checkObjectPattern(check, pattern, type)

      break
    }
    default: {
      break
    }
  }
}

function checkProgram(analysis: Analysis, program: TSESTree.Program) {
  const names = exportedNames(program)

  for (const statement of program.body) {
    if (statement.type === AST_NODE_TYPES.VariableDeclaration) {
      checkDeclaration({ ...analysis, isExported: (name) => {
        return names.has(name)
      } }, statement)
    }

    if (
      statement.type === AST_NODE_TYPES.ExportNamedDeclaration
      && statement.declaration?.type === AST_NODE_TYPES.VariableDeclaration
    ) {
      checkDeclaration({ ...analysis, isExported: () => {
        return true
      } }, statement.declaration)
    }

    if (
      statement.type === AST_NODE_TYPES.ExportDefaultDeclaration
      && statement.declaration.type !== AST_NODE_TYPES.Identifier
      && definitionsOf(analysis, statement.declaration).some((definition) => {
        return !isCollected(definition)
      })
    ) {
      analysis.context.report({ messageId: 'nestedTooDeep', data: { name: 'default' }, node: statement.declaration })
    }
  }
}

function definitionsOf({ checker, services }: Analysis, node: TSESTree.Node) {
  return heldDefinitions(checker, services.getTypeAtLocation(node))
}

// The names the file exports through `export { … }` and `export default name`.
function exportedNames(program: TSESTree.Program) {
  return new Set(
    program.body.flatMap((statement) => {
      if (statement.type === AST_NODE_TYPES.ExportNamedDeclaration && statement.source === null) {
        return statement.specifiers.map(({ local }) => {
          return local.name
        })
      }

      return (
        statement.type === AST_NODE_TYPES.ExportDefaultDeclaration
        && statement.declaration.type === AST_NODE_TYPES.Identifier
      )
        ? statement.declaration.name
        : []
    }),
  )
}

// Whether the bit set `flags` holds `flag`.
function hasFlag(flags: number, flag: number) {
  // eslint-disable-next-line no-bitwise -- TypeScript's flags are bit sets.
  return (flags & flag) !== 0
}

function heldDefinitions(checker: ts.TypeChecker, type: ts.Type, depth = 0): Held[] {
  if (type.isUnion()) {
    return type.types.flatMap((member) => {
      return heldDefinitions(checker, member, depth)
    })
  }

  const kind = brandOf(type)

  if (kind !== undefined) {
    return [{ depth, kind }]
  }

  if (depth >= MAX_DEPTH) {
    return []
  }

  return itemTypes(checker, type).flatMap((item) => {
    return heldDefinitions(checker, item, depth + 1)
  })
}

function isCollected({ depth }: Held) {
  return depth <= COLLECTED_DEPTH
}

function isObjectLiteral(type: ts.Type) {
  return isObjectType(type) && hasFlag(type.objectFlags, ts.ObjectFlags.ObjectLiteral)
}

function isObjectType(type: ts.Type): type is ts.ObjectType {
  return hasFlag(type.flags, ts.TypeFlags.Object)
}

// Whether the code reads the variable `identifier` declares. `true` when it cannot be found.
function isRead(sourceCode: Readonly<TSESLint.SourceCode>, identifier: TSESTree.Identifier) {
  const variable = ASTUtilities.findVariable(sourceCode.getScope(identifier), identifier)

  return variable?.references.some((reference) => {
    return reference.isRead()
  }) ?? true
}

// An instance of a generic type, arrays and tuples included.
function isTypeReference(type: ts.Type): type is ts.TypeReference {
  return isObjectType(type) && hasFlag(type.objectFlags, ts.ObjectFlags.Reference)
}

// The types of the items of an array, a tuple or a plain object.
function itemTypes(checker: ts.TypeChecker, type: ts.Type): readonly ts.Type[] {
  if ((checker.isArrayType(type) || checker.isTupleType(type)) && isTypeReference(type)) {
    return checker.getTypeArguments(type)
  }

  if (isObjectLiteral(type)) {
    return type.getProperties().map((property) => {
      return checker.getTypeOfSymbol(property)
    })
  }

  return []
}

function propertyKey({ computed, key }: TSESTree.Property) {
  if (computed) {
    return undefined
  }

  return key.type === AST_NODE_TYPES.Identifier ? key.name : String(key.value)
}

// A function needs no export of its own when a collected trigger executes it.
function requiresExport({ kind }: Held) {
  return kind !== 'function'
}

export const requireCollectedDefinitions = createRule({
  name: 'require-collected-definitions',
  meta: {
    type: 'problem',
    docs: {
      description:
        'require the pgExtension, pgFunction and pgTrigger definitions of a schema file to be exported where drizzle-pg-extended collects them',
      url: 'https://github.com/elindorath/food/blob/v0.0.0/eslint-plugin-drizzle-pg-extended/docs/rules/require-collected-definitions.md',
    },
    schema: [],
    messages: {
      discarded:
        'This call returns a pgExtension, pgFunction or pgTrigger definition and discards it: drizzle-pg-extended only collects the exports of the schema files.',
      leftOut:
        'This destructuring leaves out {{item}}, which holds a pgExtension or pgTrigger definition: drizzle-pg-extended only collects the exports of the schema files.',
      nestedTooDeep:
        '`{{name}}` holds a pgExtension, pgFunction or pgTrigger definition more than one array or object deep, where drizzle-pg-extended does not collect it: destructure it, or export the definition on its own.',
      notExported:
        '`{{name}}` holds a pgExtension or pgTrigger definition but is neither exported nor read: drizzle-pg-extended only collects the exports of the schema files.',
    },
    languages: ['js/js'],
  },
  create(context) {
    const services = ESLintUtilities.getParserServices(context)
    const analysis = { checker: services.program.getTypeChecker(), context, services }

    return {
      CallExpression(node) {
        // A call that is a statement of its own discards what it returns.
        if (node.parent.type === AST_NODE_TYPES.ExpressionStatement && definitionsOf(analysis, node).length > 0) {
          context.report({ messageId: 'discarded', node })
        }
      },
      Program(program) {
        checkProgram(analysis, program)
      },
    }
  },
})

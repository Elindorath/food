import { AST_NODE_TYPES, ASTUtils as ASTUtilities, TSESLint } from '@typescript-eslint/utils'

import type { TSESTree } from '@typescript-eslint/utils'

const LIBRARY = 'drizzle-pg-extended'

type Context = Readonly<TSESLint.RuleContext<string, readonly unknown[]>>

// `import { a as b }` imports `a`, also written `import { 'a' as b }`.
function importedName(specifier: TSESTree.ImportSpecifier) {
  return specifier.imported.type === AST_NODE_TYPES.Identifier ? specifier.imported.name : specifier.imported.value
}

// Whether `callee` is the export `name` of the library, imported by name or through a namespace.
function isLibraryFunction(callee: TSESTree.Expression, name: string, context: Context) {
  if (callee.type === AST_NODE_TYPES.Identifier) {
    const specifier = libraryImport(callee, callee.name, context)

    return specifier?.type === AST_NODE_TYPES.ImportSpecifier && importedName(specifier) === name
  }

  return (
    callee.type === AST_NODE_TYPES.MemberExpression
    && callee.object.type === AST_NODE_TYPES.Identifier
    && ASTUtilities.getPropertyName(callee) === name
    && libraryImport(callee, callee.object.name, context)?.type === AST_NODE_TYPES.ImportNamespaceSpecifier
  )
}

// The import of the library that `name` resolves to where `node` is.
function libraryImport(node: TSESTree.Node, name: string, context: Context) {
  const definition = ASTUtilities.findVariable(context.sourceCode.getScope(node), name)?.defs[0]

  return (
    definition?.type === TSESLint.Scope.DefinitionType.ImportBinding
    && definition.parent.type === AST_NODE_TYPES.ImportDeclaration
    && definition.parent.source.value === LIBRARY
  )
    ? definition.node
    : undefined
}

export {
  importedName,
  isLibraryFunction,
  LIBRARY,
}

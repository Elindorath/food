import { AST_NODE_TYPES, ASTUtils as ASTUtilities } from '@typescript-eslint/utils'

import type { TSESLint, TSESTree } from '@typescript-eslint/utils'

export type Restriction<TMessageId extends string> = {
  readonly data: { readonly [key: string]: string; };
  readonly messageId: TMessageId;
}

/**
 * Reports the exports of the modules `source` matches that `restrictions` names, imported by name or read from a
 * namespace import. The report's data holds `name`, the export, with the restriction's own.
 */
export function restrictImports<TMessageId extends string>(
  context: Readonly<TSESLint.RuleContext<TMessageId, readonly unknown[]>>,
  source: RegExp,
  restrictions: ReadonlyMap<string, Restriction<TMessageId>>,
): TSESLint.RuleListener {
  function report(node: TSESTree.Node, name: string) {
    const restriction = restrictions.get(name)

    if (restriction !== undefined) {
      context.report({ messageId: restriction.messageId, data: { ...restriction.data, name }, node })
    }
  }

  // `namespace.name`, the reads of the exports of a namespace import.
  function reportNamespaceReads(specifier: TSESTree.ImportNamespaceSpecifier) {
    const references = context.sourceCode.getDeclaredVariables(specifier).flatMap((variable) => {
      return variable.references
    })

    for (const { identifier } of references) {
      const { parent } = identifier
      // A reference in JSX is a `JSXIdentifier`, which no `MemberExpression` holds.
      const name = (identifier.type === AST_NODE_TYPES.Identifier && parent.type === AST_NODE_TYPES.MemberExpression && parent.object === identifier)
        ? ASTUtilities.getPropertyName(parent)
        : null

      if (name !== null) {
        report(parent, name)
      }
    }
  }

  return {
    ImportDeclaration(node) {
      if (node.importKind === 'type' || !source.test(node.source.value)) {
        return
      }

      for (const specifier of node.specifiers) {
        if (specifier.type === AST_NODE_TYPES.ImportSpecifier && specifier.importKind !== 'type') {
          report(specifier, importedName(specifier))
        }

        if (specifier.type === AST_NODE_TYPES.ImportNamespaceSpecifier) {
          reportNamespaceReads(specifier)
        }
      }
    },
  }
}

// `import { a as b }` imports `a`, also written `import { 'a' as b }`.
function importedName(specifier: TSESTree.ImportSpecifier) {
  return specifier.imported.type === AST_NODE_TYPES.Identifier ? specifier.imported.name : specifier.imported.value
}

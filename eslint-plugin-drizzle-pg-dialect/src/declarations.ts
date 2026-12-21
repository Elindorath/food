import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { AST_NODE_TYPES } from '@typescript-eslint/utils'
import ts from 'typescript'

import type { ParserServicesWithTypeInformation, TSESTree } from '@typescript-eslint/utils'

/** A function of the dialect, and the module that exports it, as `query-condition/query-condition`. */
type DialectFunction = {
  readonly module: string;
  readonly name: string;
}

const DRIZZLE_ORM = path.join('node_modules', 'drizzle-orm')

const DRIZZLE_PG_CORE = path.join(DRIZZLE_ORM, 'pg-core')

const DRIZZLE_SQL = path.join(DRIZZLE_ORM, 'sql', 'sql.d.ts')

// The declarations of what `node` names, through the imports that rename it. `a.b` names `b`.
function declarations(services: ParserServicesWithTypeInformation, node: TSESTree.Node) {
  const checker = services.program.getTypeChecker()
  const named = node.type === AST_NODE_TYPES.MemberExpression ? node.property : node
  const symbol = checker.getSymbolAtLocation(services.esTreeNodeToTSNodeMap.get(named))
  // eslint-disable-next-line no-bitwise -- Symbol flags are a bit set.
  const target = (symbol === undefined || (symbol.flags & ts.SymbolFlags.Alias) === 0) ? symbol : checker.getAliasedSymbol(symbol)

  return (target?.declarations ?? []).map((declaration) => {
    return {
      name: target?.name,
      file: path.resolve(declaration.getSourceFile().fileName),
    }
  })
}

// The files that declare the dialect's module `module`: its source in the monorepo, its `.d.ts` once published.
function dialectFiles(module: string) {
  // eslint-disable-next-line n/no-sync -- ESLint runs rules synchronously.
  const file = fs.realpathSync(fileURLToPath(import.meta.resolve(`drizzle-pg-dialect/${module}`)))
  const base = file.slice(0, -path.extname(file).length)

  return new Set([`${base}.d.ts`, `${base}.ts`])
}

// Whether `node` names the function `name` of the dialect's module `module`, as `query-condition/query-condition`.
function isDialectFunction(services: ParserServicesWithTypeInformation, node: TSESTree.Node, { name, module }: DialectFunction) {
  const files = dialectFiles(module)

  return declarations(services, node).some((declaration) => {
    return declaration.name === name && files.has(declaration.file)
  })
}

// Whether `property` names a method that drizzle-orm declares in one of `modules` of `pg-core`, as `db` or `query-builders/select`.
function isDrizzleMethod(services: ParserServicesWithTypeInformation, property: TSESTree.Node, modules: readonly string[]) {
  const files = modules.map((module) => {
    return path.join(DRIZZLE_PG_CORE, `${module}.d.ts`)
  })

  return declarations(services, property).some(({ file }) => {
    return files.some((ending) => {
      return file.endsWith(ending)
    })
  })
}

// Whether `node` names the `sql` template tag of drizzle-orm.
function isDrizzleSql(services: ParserServicesWithTypeInformation, node: TSESTree.Node) {
  return declarations(services, node).some(({ name, file }) => {
    return name === 'sql' && file.endsWith(DRIZZLE_SQL)
  })
}

export { isDialectFunction, isDrizzleMethod, isDrizzleSql }

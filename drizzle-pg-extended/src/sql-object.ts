// A database object drizzle-kit cannot express, which `drizzle-pg-extended` writes into migrations.
type SqlObject = {
  create: string[];
  drop: string[];
  // Created before the schema migration, which may need it, and dropped after it.
  extension: boolean;
  // Identifies the object from one generation to the next.
  key: string;
  // The keys of the objects it needs: it is dropped before them, created after them, and dropped with them.
  dependsOn?: string[];
  // Changes it in place, keeping what depends on it, while `signature` stays the same.
  replace?: { signature: string; statements: string[]; };
}

function isSameObject(left: SqlObject, right: SqlObject) {
  return JSON.stringify([left.extension, left.create]) === JSON.stringify([right.extension, right.create])
}

// By code unit, so that the order of the saved state does not depend on the locale.
function sortByKey(objects: SqlObject[]) {
  return objects.toSorted((left, right) => {
    return left.key < right.key ? -1 : Number(left.key > right.key)
  })
}

export { isSameObject, sortByKey }
export type { SqlObject }

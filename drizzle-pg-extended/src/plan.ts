import { isSameObject, sortByKey } from './sql-object.ts'

import type { SqlObject } from './sql-object.ts'

// `pre` runs before the schema migration, `post` after it.
type Phase = 'post' | 'pre'

type Plan = {
  // The objects the database holds once the statements have run.
  objects: SqlObject[];
  statements: string[];
}

function byKey(objects: SqlObject[]) {
  return new Map(objects.map((object) => {
    return [object.key, object]
  }))
}

function canReplace(object: SqlObject, next: SqlObject) {
  return object.replace !== undefined && object.replace.signature === next.replace?.signature
}

// Each object after those of the list it depends on, the others in the order given.
function dependencyOrder(objects: SqlObject[]) {
  const listed = byKey(objects)
  const visited = new Set<string>()
  const ordered: SqlObject[] = []

  const visit = (object: SqlObject) => {
    if (visited.has(object.key)) {
      return
    }

    visited.add(object.key)

    const dependencies = (object.dependsOn ?? []).flatMap((key) => {
      return listed.get(key) ?? []
    })

    for (const dependency of dependencies) {
      visit(dependency)
    }

    ordered.push(object)
  }

  for (const object of objects) {
    visit(object)
  }

  return ordered
}

// An extension that went away is dropped after the schema migration, which may still need it.
function isStale(object: SqlObject, next: SqlObject | undefined) {
  return next === undefined ? !object.extension : (!isSameObject(object, next) && !canReplace(object, next))
}

// The statements that move the database from `previous` towards `current`, and the objects it then holds.
function plan(previous: SqlObject[], current: SqlObject[], phase: Phase): Plan {
  return phase === 'pre' ? planPre(previous, current) : planPost(previous, current)
}

/*
 * Creates what is new or was dropped, replaces what changed in place, then drops the extensions nothing declares any
 * more. Starts with what `pre` would have written, in case it did not run.
 */
function planPost(previous: SqlObject[], current: SqlObject[]): Plan {
  const pre = planPre(previous, current)
  const done = byKey(pre.objects)
  const wanted = byKey(current)
  const changed = dependencyOrder(
    current.filter((object) => {
      const known = done.get(object.key)

      return !object.extension && (known === undefined || !isSameObject(known, object))
    }),
  )
  const droppedExtensions = pre.objects.filter((object) => {
    return object.extension && !wanted.has(object.key)
  })

  return {
    objects: current,
    statements: [
      ...pre.statements,
      // What `pre` kept although it changed can be replaced.
      ...changed.flatMap((object) => {
        return done.has(object.key) ? (object.replace?.statements ?? []) : object.create
      }),
      ...droppedExtensions.flatMap((object) => {
        return object.drop
      }),
    ],
  }
}

/*
 * Drops what is stale, while the tables and functions are still those of the previous migrations, then replaces and
 * creates the extensions the schema migration may need.
 */
function planPre(previous: SqlObject[], current: SqlObject[]): Plan {
  const stale = staleObjects(previous, current)
  const kept = byKey(previous.filter((object) => {
    return !stale.includes(object)
  }))
  const extensions = current.filter(({ extension }) => {
    return extension
  })
  const replacedExtensions = extensions.filter((object) => {
    const known = kept.get(object.key)

    return known !== undefined && !isSameObject(known, object)
  })
  const addedExtensions = extensions.filter((object) => {
    return !kept.has(object.key)
  })

  for (const object of Iterator.concat(replacedExtensions, addedExtensions)) {
    kept.set(object.key, object)
  }

  return {
    objects: sortByKey(kept.values().toArray()),
    statements: [
      ...dependencyOrder(stale)
        .toReversed()
        .flatMap((object) => {
          return object.drop
        }),
      ...replacedExtensions.flatMap((object) => {
        return object.replace?.statements ?? []
      }),
      ...addedExtensions.flatMap((object) => {
        return object.create
      }),
    ],
  }
}

// What went away or changed in a way `replace` cannot apply, and what depends on it.
function staleObjects(previous: SqlObject[], current: SqlObject[]) {
  const wanted = byKey(current)
  const stale = new Set(previous.filter((object) => {
    return isStale(object, wanted.get(object.key))
  }).map(({ key }) => {
    return key
  }))

  for (let hasGrown = true; hasGrown;) {
    const dependents = previous.filter((object) => {
      return !object.extension && !stale.has(object.key) && (object.dependsOn ?? []).some((key) => {
        return stale.has(key)
      })
    })

    for (const { key } of dependents) {
      stale.add(key)
    }

    hasGrown = dependents.length > 0
  }

  return previous.filter(({ key }) => {
    return stale.has(key)
  })
}

export { plan }
export type { Phase, Plan }

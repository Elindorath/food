import { sql } from 'drizzle-orm'
import { foreignKey, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { createFunctionSql, createTriggerSql } from 'drizzle-pg-extended'
import { describe, expect, it } from 'vitest'

import { buildIdentity } from '../column-helpers/build-identity.ts'

import { pgAggregateInvariant } from './aggregate-invariant.ts'

const ingredient = pgTable('ingredient', { id: buildIdentity() })

const ingredientUnit = pgTable(
  'ingredient_unit',
  { ingredientId: uuid('ingredient_id').notNull(), unitCode: text('unit_code').notNull() },
  (table) => {
    return [foreignKey({ columns: [table.ingredientId], foreignColumns: [ingredient.id] }).onDelete('cascade')]
  },
)

const [hasUnitFunction, hasUnitTriggers] = pgAggregateInvariant(ingredient, 'has_unit', {
  components: [ingredientUnit],
  check: (rootId) => {
    return sql`EXISTS (SELECT 1 FROM ${ingredientUnit} WHERE ${ingredientUnit.ingredientId} = ${rootId})`
  },
})

describe(pgAggregateInvariant, () => {
  const functionSql = createFunctionSql(hasUnitFunction)

  it('should name the constraint and its triggers after the root', () => {
    expect(hasUnitTriggers.map(({ name }) => {
      return name
    })).toStrictEqual(['ck_ingredient_has_unit', 'ck_ingredient_has_unit'])
    expect(hasUnitFunction.name).toBe('ingredient_has_unit')
  })

  it('should read the root id from the changed row, with the type of the root key', () => {
    expect(functionSql).toContain('root_id "ingredient"."id"%TYPE;')
    expect(functionSql).toContain('root_id := changed ->> TG_ARGV[0];')
  })

  it('should skip a deleted root', () => {
    expect(functionSql).toContain('IF NOT EXISTS (SELECT 1 FROM "ingredient" WHERE "ingredient"."id" = root_id) THEN')
  })

  it('should raise a check violation named after the constraint when the rule fails', () => {
    expect(functionSql).toContain(
      'IF NOT (EXISTS (SELECT 1 FROM "ingredient_unit" WHERE "ingredient_unit"."ingredient_id" = root_id)) THEN',
    )
    expect(functionSql).toContain(`ERRCODE = 'check_violation',`)
    expect(functionSql).toContain(`CONSTRAINT = 'ck_ingredient_has_unit',`)
  })

  it('should check at commit, from the root and from each component', () => {
    expect(hasUnitTriggers.map((trigger) => {
      return createTriggerSql(trigger)
    })).toStrictEqual([
      [
        'CREATE CONSTRAINT TRIGGER "ck_ingredient_has_unit"',
        'AFTER INSERT OR UPDATE ON "ingredient"',
        'DEFERRABLE INITIALLY DEFERRED',
        'FOR EACH ROW',
        `EXECUTE FUNCTION "ingredient_has_unit"('id');`,
      ].join('\n'),
      [
        'CREATE CONSTRAINT TRIGGER "ck_ingredient_has_unit"',
        'AFTER INSERT OR UPDATE OR DELETE ON "ingredient_unit"',
        'DEFERRABLE INITIALLY DEFERRED',
        'FOR EACH ROW',
        `EXECUTE FUNCTION "ingredient_has_unit"('ingredient_id');`,
      ].join('\n'),
    ])
    expect(hasUnitTriggers.every(({ function: target }) => {
      return target === hasUnitFunction
    })).toBe(true)
  })

  it('should reject a component without a foreign key to the root', () => {
    const orphan = pgTable('orphan', { ingredientId: uuid('ingredient_id').notNull() })

    expect(() => {
      return pgAggregateInvariant(ingredient, 'has_orphan', { components: [orphan], check: () => {
        return sql`true`
      } })
    }).toThrow(
      'orphan has no foreign key to ingredient.id',
    )
  })
})

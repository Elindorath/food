import { requireCollectedDefinitions } from './require-collected-definitions.ts'
import { runRule } from './rule-tester.ts'

// A table, its trigger and the function the trigger executes, then factories shaped as those of the schema files.
const prelude = `import { integer, pgTable } from 'drizzle-orm/pg-core'
import { pgExtension, pgFunction, pgTrigger } from 'drizzle-pg-extended'

const setNow = pgFunction('set_now', { returns: 'trigger', language: 'plpgsql', body: '' })
const table = pgTable('t', { id: integer('id') })
function trigger() {
  return pgTrigger('set_now', { table, timing: 'before', events: ['update'], forEach: 'row', function: setNow })
}
function entity() {
  return [table, [trigger()]] as const
}
function objectEntity() {
  return { table, triggers: [trigger()] }
}
`

runRule('require-collected-definitions', requireCollectedDefinitions, {
  invalid: [
    {
      code: `${prelude}export const tableKind = entity()`,
      errors: [{ messageId: 'nestedTooDeep', data: { name: 'tableKind' } }],
    },
    {
      code: `${prelude}export default [[trigger()]]`,
      errors: [{ messageId: 'nestedTooDeep', data: { name: 'default' } }],
    },
    {
      code: `${prelude}export const [tableKind] = entity()`,
      errors: [{ messageId: 'leftOut', data: { item: 'element 1' } }],
    },
    {
      code: `${prelude}export const [tableKind, , ] = [table, [trigger()]] as const`,
      errors: [{ messageId: 'leftOut', data: { item: 'element 1' } }],
    },
    {
      code: `${prelude}export const { table: objectTable } = objectEntity()`,
      errors: [{ messageId: 'leftOut', data: { item: 'property triggers' } }],
    },
    {
      code: `${prelude}const [tableKind, triggers] = entity()\nexport { tableKind }`,
      errors: [{ messageId: 'notExported', data: { name: 'triggers' } }],
    },
    {
      code: `${prelude}const extension = pgExtension('pg_trgm')`,
      errors: [{ messageId: 'notExported', data: { name: 'extension' } }],
    },
    {
      code: `${prelude}trigger()`,
      errors: [{ messageId: 'discarded' }],
    },
  ],
  valid: [
    `${prelude}export const [tableKind, triggers] = entity()`,
    `${prelude}export const { table: objectTable, triggers } = objectEntity()`,
    `${prelude}export const extension = pgExtension('pg_trgm')`,
    `${prelude}export const triggers = { setNow: trigger() }`,
    `${prelude}const setNowTrigger = trigger()\nexport { setNowTrigger }`,
    `${prelude}const setNowTrigger = trigger()\nexport const triggers = [setNowTrigger]`,
    // A trigger that a collected one executes brings its function.
    `${prelude}export const [, triggers] = [setNow, [trigger()]] as const`,
  ],
})

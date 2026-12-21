import { sql } from 'drizzle-orm'
import { integer, pgTable, pgView, text } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { pgFunction } from './pg-function.ts'
import { isPgTriggerDefinition, pgTrigger } from './pg-trigger.ts'

import type { TriggerOptions } from './pg-trigger.ts'

const post = pgTable('post', { id: integer('id').primaryKey(), title: text('title'), authorId: integer('author_id') })
const author = pgTable('author', { id: integer('id').primaryKey() })
const postView = pgView('post_view', { id: integer('id'), title: text('title') }).existing()
const remotePost = { name: 'remote_post', schema: 'remote' }

const onChange = pgFunction('on_change', { body: 'BEGIN RETURN NEW; END;', language: 'plpgsql', returns: 'trigger' })
const rowUpdate = { events: ['update'], forEach: 'row', function: onChange, table: post, timing: 'after' } as const

describe(pgTrigger, () => {
  it('should return the options with the name, as a definition', () => {
    const definition = pgTrigger('post_on_change', rowUpdate)

    expect(Object.fromEntries(Object.entries(definition))).toStrictEqual({ name: 'post_on_change', ...rowUpdate })

    const exported: unknown = definition

    expect(isPgTriggerDefinition(exported)).toBe(true)
  })

  it('should freeze the definition and copy its lists', () => {
    const events: Array<'insert' | 'update'> = ['insert', 'update']
    const definition = pgTrigger('post_on_write', { ...rowUpdate, events })

    events.push('update')

    expect(definition.events).toStrictEqual(['insert', 'update'])
    expect(Object.isFrozen(definition)).toBe(true)
    expect(Object.isFrozen(definition.events)).toBe(true)
  })

  it('should keep tables, columns, templates and functions as they are', () => {
    const when = sql`NEW.title IS NOT NULL`
    const definition = pgTrigger('post_on_write', {
      arguments: ['title', 1, post.title],
      columns: [post.title],
      events: ['insert', 'update'],
      forEach: 'row',
      function: onChange,
      table: post,
      timing: 'before',
      when,
    })

    expect(definition.table).toBe(post)
    expect(definition.columns?.[0]).toBe(post.title)
    expect(definition.when).toBe(when)
    expect(definition.function).toBe(onChange)
    expect(definition.arguments?.[2]).toBe(post.title)
  })

  it.for<[string, TriggerOptions]>([
    ['a row-level trigger with a callback condition', { ...rowUpdate, columns: [post.title, 'author_id'] as const, when: ({ NEW, OLD }: { NEW: { title: unknown; }; OLD: { title: unknown; }; }) => {
      return sql`${OLD.title} IS DISTINCT FROM ${NEW.title}`
    } }],
    ['a statement-level trigger with truncate', { events: ['insert', 'truncate'], forEach: 'statement', function: onChange, table: post, timing: 'after', when: 'true' }],
    ['a trigger on a table by name', { events: ['delete'], forEach: 'row', function: onChange, table: { name: 'post', schema: 'app' }, timing: 'before', when: 'OLD.id > 0' }],
    ['a trigger on a foreign table', { events: ['insert'], forEach: 'row', foreignTable: remotePost, function: onChange, timing: 'before' }],
    ['a statement-level trigger on a view', { columns: ['title'], events: ['update'], forEach: 'statement', function: onChange, timing: 'after', view: postView }],
    ['an instead of trigger on a view', { events: ['insert', 'update', 'delete'], function: onChange, timing: 'instead of', view: postView }],
    ['an instead of trigger on a view by name', { events: ['insert'], forEach: 'row', function: onChange, timing: 'instead of', view: { name: 'post_view' } }],
    ['transition tables on a row-level trigger', { ...rowUpdate, referencing: { new: 'new_post', old: 'old_post' } }],
    ['transition tables on a statement-level trigger', { events: ['delete'], forEach: 'statement', function: onChange, referencing: { old: 'old_post' }, table: post, timing: 'after' }],
    ['a constraint trigger', { columns: [post.authorId], constraint: true, events: ['insert', 'update'], function: onChange, table: post, timing: 'after' }],
    ['a constraint trigger with every option', { constraint: { deferrable: 'initially deferred', from: author }, events: ['delete'], forEach: 'row', function: onChange, table: post, timing: 'after' }],
    ['a constraint trigger from a table by name', { constraint: { deferrable: 'initially immediate', from: { name: 'author' } }, events: ['insert'], function: onChange, table: post, timing: 'after' }],
    ['or replace', { ...rowUpdate, orReplace: true }],
    ['a function by name', { ...rowUpdate, function: { name: 'on_change', schema: 'app' } }],
  ])('should accept %s', ([, options]) => {
    expect(() => {
      return pgTrigger('t', options)
    }).not.toThrow()
  })

  it.for<[string, string, unknown, string]>([
    ['an empty name', '', rowUpdate, 'pgTrigger name must be a non-empty string'],
    ['a name over 63 bytes', 'é'.repeat(32), rowUpdate, 'pgTrigger name must be at most 63 bytes'],
    ['missing options', 't', undefined, "pgTrigger('t') options must be an object"],
    ['no target', 't', { ...rowUpdate, table: undefined }, "pgTrigger('t') needs exactly one of table, view or foreignTable"],
    ['two targets', 't', { ...rowUpdate, view: postView }, "pgTrigger('t') needs exactly one of table, view or foreignTable"],
    ['a target without a name', 't', { ...rowUpdate, table: { schema: 'app' } }, "pgTrigger('t') table name must be a non-empty string"],
    ['an unknown timing', 't', { ...rowUpdate, timing: 'during' }, "pgTrigger('t') timing must be one of after, before, instead of"],
    ['no event', 't', { ...rowUpdate, events: [] }, "pgTrigger('t') events must list at least one of insert, update, delete, truncate"],
    ['an unknown event', 't', { ...rowUpdate, events: ['select'] }, "pgTrigger('t') events[0] must be one of delete, insert, truncate, update"],
    ['an event listed twice', 't', { ...rowUpdate, events: ['update', 'update'] }, "pgTrigger('t') events lists update twice"],
    ['an unknown level', 't', { ...rowUpdate, forEach: 'each' }, "pgTrigger('t') forEach must be one of row, statement"],
    ['no level for an after trigger', 't', { ...rowUpdate, forEach: undefined }, "pgTrigger('t') forEach is required for before and after triggers"],
    ['a row-level truncate trigger', 't', { ...rowUpdate, events: ['truncate'] }, "pgTrigger('t') events truncate needs a statement-level trigger"],
    ['an instead of trigger on a table', 't', { ...rowUpdate, timing: 'instead of' }, "pgTrigger('t') timing instead of needs a view"],
    ['a statement-level instead of trigger', 't', { events: ['insert'], forEach: 'statement', function: onChange, timing: 'instead of', view: postView }, "pgTrigger('t') forEach must be row for an instead of trigger"],
    ['an instead of trigger with a condition', 't', { events: ['insert'], function: onChange, timing: 'instead of', view: postView, when: 'true' }, "pgTrigger('t') when is not supported by instead of triggers"],
    ['an instead of trigger with columns', 't', { columns: ['title'], events: ['update'], function: onChange, timing: 'instead of', view: postView }, "pgTrigger('t') columns are not supported by instead of triggers"],
    ['a row-level after trigger on a view', 't', { events: ['insert'], forEach: 'row', function: onChange, timing: 'after', view: postView }, "pgTrigger('t') forEach must be statement for a before or after trigger on a view"],
    ['a constraint trigger with or replace', 't', { ...rowUpdate, constraint: true, orReplace: true }, "pgTrigger('t') orReplace is not supported by constraint triggers"],
    ['a before constraint trigger', 't', { ...rowUpdate, constraint: true, timing: 'before' }, "pgTrigger('t') timing must be after for a constraint trigger"],
    ['a statement-level constraint trigger', 't', { ...rowUpdate, constraint: true, forEach: 'statement' }, "pgTrigger('t') forEach must be row for a constraint trigger"],
    ['a constraint trigger on a foreign table', 't', { constraint: true, events: ['insert'], foreignTable: remotePost, function: onChange, timing: 'after' }, "pgTrigger('t') foreignTable cannot have a constraint trigger"],
    ['an unknown deferrability', 't', { ...rowUpdate, constraint: { deferrable: 'later' } }, "pgTrigger('t') constraint.deferrable must be one of initially deferred, initially immediate"],
    ['a constraint that is not an object', 't', { ...rowUpdate, constraint: 'yes' }, "pgTrigger('t') constraint must be true or { from?, deferrable? }"],
    ['columns without the update event', 't', { ...rowUpdate, columns: [post.title], events: ['insert'] }, "pgTrigger('t') columns only apply to the update event"],
    ['no column', 't', { ...rowUpdate, columns: [] }, "pgTrigger('t') columns must list at least one column"],
    ['a column of another table', 't', { ...rowUpdate, columns: [author.id] }, "pgTrigger('t') columns[0] must be a column of the trigger's table, got id"],
    ['transition tables on a before trigger', 't', { ...rowUpdate, referencing: { new: 'new_post' }, timing: 'before' }, "pgTrigger('t') referencing needs an after trigger"],
    ['transition tables on a constraint trigger', 't', { ...rowUpdate, constraint: true, referencing: { new: 'new_post' } }, "pgTrigger('t') referencing is not supported by constraint triggers"],
    ['transition tables on a foreign table', 't', { events: ['insert'], forEach: 'statement', foreignTable: remotePost, function: onChange, referencing: { new: 'n' }, timing: 'after' }, "pgTrigger('t') referencing needs a table"],
    ['transition tables with two events', 't', { ...rowUpdate, events: ['insert', 'update'], referencing: { new: 'new_post' } }, "pgTrigger('t') referencing needs a single event"],
    ['transition tables with columns', 't', { ...rowUpdate, columns: [post.title], referencing: { new: 'new_post' } }, "pgTrigger('t') referencing cannot be used with columns"],
    ['transition tables without a name', 't', { ...rowUpdate, referencing: {} }, "pgTrigger('t') referencing must name old, new or both"],
    ['an old table on insert', 't', { ...rowUpdate, events: ['insert'], referencing: { old: 'old_post' } }, "pgTrigger('t') referencing.old needs an update or delete event"],
    ['a new table on delete', 't', { ...rowUpdate, events: ['delete'], referencing: { new: 'new_post' } }, "pgTrigger('t') referencing.new needs an insert or update event"],
    ['two transition tables of the same name', 't', { ...rowUpdate, referencing: { new: 'rows', old: 'rows' } }, "pgTrigger('t') referencing needs different names for old and new"],
    ['a callback condition on a statement-level trigger', 't', { ...rowUpdate, forEach: 'statement', when: () => {
      return 'true'
    } }, "pgTrigger('t') when callback needs a row-level trigger"],
    ['a callback condition on a table by name', 't', { ...rowUpdate, table: { name: 'post' }, when: () => {
      return 'true'
    } }, "pgTrigger('t') when callback needs a Drizzle table"],
    ['a condition that is not SQL', 't', { ...rowUpdate, when: true }, "pgTrigger('t') when must be a string, a sql`` template or a callback"],
    ['a function that does not return trigger', 't', { ...rowUpdate, function: pgFunction('count_posts', { body: 'SELECT 1', language: 'sql', returns: 'bigint' }) }, "pgTrigger('t') function count_posts must take no arguments and return trigger"],
    ['a function with arguments', 't', { ...rowUpdate, function: pgFunction('notify', { arguments: [{ name: 'channel', type: 'text' }], body: 'BEGIN RETURN NEW; END;', language: 'plpgsql', returns: 'trigger' }) }, "pgTrigger('t') function notify must take no arguments and return trigger"],
    ['a function reference with a body', 't', { ...rowUpdate, function: { name: 'f', body: 'BEGIN END;' } }, "pgTrigger('t') function must be a pgFunction definition or a { name, schema? } reference"],
    ['a function without a name', 't', { ...rowUpdate, function: { schema: 'app' } }, "pgTrigger('t') function name must be a non-empty string"],
    ['arguments that are not an array', 't', { ...rowUpdate, arguments: 'title' }, "pgTrigger('t') arguments must be an array"],
    ['an argument that is not text, a number nor a column', 't', { ...rowUpdate, arguments: [Number.NaN] }, "pgTrigger('t') arguments[0] must be a string, a number or a column"],
  ])('should reject %s', ([, name, options, message]) => {
    expect(() => {
      // @ts-expect-error: TS2345 because the options of the cases are `unknown`, so that the invalid ones can be passed
      return pgTrigger(name, options)
    }).toThrow(message)
  })

  describe(isPgTriggerDefinition, () => {
    it('should only recognize pgTrigger definitions', () => {
      const exported: unknown = pgTrigger('t', rowUpdate)

      expect(isPgTriggerDefinition(exported)).toBe(true)
      expect(isPgTriggerDefinition(onChange)).toBe(false)
      expect(isPgTriggerDefinition({ name: 't' })).toBe(false)
      expect(isPgTriggerDefinition(undefined)).toBe(false)
    })
  })
})

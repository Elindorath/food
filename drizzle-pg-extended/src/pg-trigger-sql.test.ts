import { sql } from 'drizzle-orm'
import { integer, pgSchema, pgTable, pgView, text } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'

import { pgFunction } from './pg-function.ts'
import { pgTrigger } from './pg-trigger.ts'
import { createTriggerSql, dropTriggerSql } from './pg-trigger-sql.ts'

const post = pgTable('post', { id: integer('id').primaryKey(), title: text('title'), authorId: integer('author_id') })
const author = pgSchema('app').table('author', { id: integer('id').primaryKey() })
const postView = pgView('post_view', { id: integer('id'), title: text('title') }).existing()

const onChange = pgFunction('on_change', { body: 'BEGIN RETURN NEW; END;', language: 'plpgsql', returns: 'trigger' })

const postOnChange = pgTrigger('post_on_change', {
  arguments: ['title', 1, post.authorId],
  columns: [post.title, 'author_id'],
  events: ['update'],
  forEach: 'row',
  function: onChange,
  table: post,
  timing: 'after',
  when: ({ NEW, OLD }) => {
    return sql`${OLD.title} IS DISTINCT FROM ${NEW.title}`
  },
})

describe('pgTriggerSql', () => {
  describe(createTriggerSql, () => {
    it('should write a row-level trigger, with a callback condition and arguments', () => {
      expect(createTriggerSql(postOnChange)).toBe(
        [
          'CREATE TRIGGER "post_on_change"',
          'AFTER UPDATE OF "title", "author_id" ON "post"',
          'FOR EACH ROW',
          'WHEN (OLD."title" IS DISTINCT FROM NEW."title")',
          `EXECUTE FUNCTION "on_change"('title', '1', 'author_id');`,
        ].join('\n'),
      )
    })

    it('should write a statement-level trigger on a table by name, in its event order', () => {
      const definition = pgTrigger('post_audit', {
        events: ['delete', 'insert'],
        forEach: 'statement',
        function: { name: 'audit', schema: 'app' },
        orReplace: true,
        table: { name: 'post', schema: 'app' },
        timing: 'before',
        when: 'true',
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE OR REPLACE TRIGGER "post_audit"',
          'BEFORE DELETE OR INSERT ON "app"."post"',
          'FOR EACH STATEMENT',
          'WHEN (true)',
          'EXECUTE FUNCTION "app"."audit"();',
        ].join('\n'),
      )
    })

    it('should inline the values of a sql template condition', () => {
      const definition = pgTrigger('post_not_draft', {
        events: ['insert'],
        forEach: 'row',
        function: onChange,
        table: post,
        timing: 'before',
        when: sql`NEW.title <> ${"it's a draft"}`,
      })

      expect(createTriggerSql(definition)).toContain(`WHEN (NEW.title <> 'it''s a draft')`)
    })

    it('should write an instead of trigger on a view, row-level by default', () => {
      const definition = pgTrigger('post_view_write', {
        events: ['insert', 'update'],
        function: onChange,
        timing: 'instead of',
        view: postView,
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE TRIGGER "post_view_write"',
          'INSTEAD OF INSERT OR UPDATE ON "post_view"',
          'FOR EACH ROW',
          'EXECUTE FUNCTION "on_change"();',
        ].join('\n'),
      )
    })

    it('should write a constraint trigger with its referenced table and deferrability', () => {
      const definition = pgTrigger('post_author_exists', {
        constraint: { deferrable: 'initially deferred', from: author },
        events: ['insert', 'update'],
        function: { name: 'check_author' },
        table: post,
        timing: 'after',
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE CONSTRAINT TRIGGER "post_author_exists"',
          'AFTER INSERT OR UPDATE ON "post"',
          'FROM "app"."author"',
          'DEFERRABLE INITIALLY DEFERRED',
          'FOR EACH ROW',
          'EXECUTE FUNCTION "check_author"();',
        ].join('\n'),
      )
    })

    it('should write a constraint trigger without options', () => {
      const definition = pgTrigger('post_checked', {
        constraint: true,
        events: ['delete'],
        function: onChange,
        table: post,
        timing: 'after',
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE CONSTRAINT TRIGGER "post_checked"',
          'AFTER DELETE ON "post"',
          'FOR EACH ROW',
          'EXECUTE FUNCTION "on_change"();',
        ].join('\n'),
      )
    })

    it('should write transition tables', () => {
      const definition = pgTrigger('post_changes', {
        events: ['update'],
        forEach: 'statement',
        function: onChange,
        referencing: { new: 'new_post', old: 'old_post' },
        table: post,
        timing: 'after',
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE TRIGGER "post_changes"',
          'AFTER UPDATE ON "post"',
          'REFERENCING OLD TABLE AS "old_post" NEW TABLE AS "new_post"',
          'FOR EACH STATEMENT',
          'EXECUTE FUNCTION "on_change"();',
        ].join('\n'),
      )
    })

    it('should write a truncate trigger on a foreign table, running a function by reference', () => {
      const definition = pgTrigger('remote_post_truncate', {
        events: ['truncate'],
        forEach: 'statement',
        foreignTable: { name: 'remote_post', schema: 'remote' },
        function: { name: 'reject_truncate', schema: 'app' },
        timing: 'before',
      })

      expect(createTriggerSql(definition)).toBe(
        [
          'CREATE TRIGGER "remote_post_truncate"',
          'BEFORE TRUNCATE ON "remote"."remote_post"',
          'FOR EACH STATEMENT',
          'EXECUTE FUNCTION "app"."reject_truncate"();',
        ].join('\n'),
      )
    })
  })

  describe(dropTriggerSql, () => {
    it('should name the trigger and its relation', () => {
      expect(dropTriggerSql(postOnChange)).toBe('DROP TRIGGER IF EXISTS "post_on_change" ON "post";')
    })

    it('should name a view by its schema', () => {
      const view = pgSchema('app').view('post_summary', { id: integer('id') }).existing()
      const definition = pgTrigger('post_summary_write', { events: ['delete'], function: onChange, timing: 'instead of', view })

      expect(dropTriggerSql(definition)).toBe('DROP TRIGGER IF EXISTS "post_summary_write" ON "app"."post_summary";')
    })
  })
})

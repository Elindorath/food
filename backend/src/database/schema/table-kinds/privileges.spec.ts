import { text } from 'drizzle-orm/pg-core'
import { readPrivileges } from 'drizzle-pg-extended'
import { describe, expect, it } from 'vitest'

import { pgEntityTable } from './entity.ts'
import { pgEventTable } from './event.ts'
import { pgHistoryTable } from './history.ts'

const [person] = pgEntityTable('person', { name: text('name') }, { businessKey: null, versioned: false })
const login = pgEventTable('login', { name: text('name') }, { occurredAt: false, sequence: false })
const [personHistory] = pgHistoryTable(person)

describe('KIND_PRIVILEGES', () => {
  it('should give the privileges of the kind by default', () => {
    expect(readPrivileges(person)).toStrictEqual({
      app_readonly: ['SELECT'],
      app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'],
    })
    expect(readPrivileges(login)).toStrictEqual({ app_readonly: ['SELECT'], app_runtime: ['SELECT', 'INSERT'] })
    expect(readPrivileges(personHistory)).toStrictEqual({ app_readonly: ['SELECT'], app_runtime: ['SELECT'] })
  })

  it('should give the privileges a table declares', () => {
    const [identity] = pgEntityTable(
      'identity',
      { email: text('email') },
      {
        businessKey: null,
        privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
        versioned: false,
      },
    )

    expect(readPrivileges(identity)).toStrictEqual({ app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] })
  })
})

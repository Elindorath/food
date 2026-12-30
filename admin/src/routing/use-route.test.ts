import { describe, expect, it } from 'vitest'

import { parseRoute, routeOf } from './use-route'

describe('routes', () => {
  it('should read back the address of a filtered list', () => {
    expect.hasAssertions()

    const { id, query, section } = parseRoute(routeOf('ingredients', new URLSearchParams({ q: 'crème & œuf' })))

    expect([section, id, query.get('q')]).toStrictEqual(['ingredients', undefined, 'crème & œuf'])
  })

  it('should read the identifier of a document, and no section at the root', () => {
    expect.hasAssertions()

    expect(parseRoute('#/recipes/r1')).toMatchObject({ id: 'r1', section: 'recipes' })
    expect(parseRoute('')).toMatchObject({ section: '' })
  })
})

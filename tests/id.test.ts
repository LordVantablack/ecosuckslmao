import { expect, it } from 'vitest'
import { newId } from '../src/core/id'

it('makes different ids in the usual form, which the server also checks', () => {
  const l = Array.from({ length: 200 }, newId)
  expect(new Set(l).size).toBe(200)
  for (const id of l) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})

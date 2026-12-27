import { expect, it } from 'vitest'
import { canReload } from '../src/data/update'
it('an update never interrupts someone', () => {
  expect(canReload({ touched: false, hidden: false, busy: false })).toBe(true) // just opened
  expect(canReload({ touched: true, hidden: false, busy: false })).toBe(false) // using it
  expect(canReload({ touched: true, hidden: true, busy: false })).toBe(true) // put away
  expect(canReload({ touched: false, hidden: true, busy: true })).toBe(false) // a form left open
})

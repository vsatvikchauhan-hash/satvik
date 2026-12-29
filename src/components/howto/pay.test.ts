import { expect, test } from 'vitest'
import { adjust, tokensDue, type Row } from './pay'

const card: Row[] = [{ cost: 5, bonus: 0, joker: 0 }, { cost: 3, bonus: 0, joker: 0 }]

test('bonuses and jokers reduce tokens due, within limits', () => {
  let rows = adjust(card, 0, 'joker', 9)
  expect(tokensDue(rows[0])).toBe(0)
  expect(rows[0].joker).toBe(5)
  expect(adjust(rows, 1, 'joker', 1)[1].joker, 'only five jokers exist').toBe(0)

  rows = adjust(rows, 0, 'bonus', 2)
  expect(rows[0]).toEqual({ cost: 5, bonus: 2, joker: 3 })
  expect(adjust(rows, 0, 'joker', 1)[0].joker, 'nothing left to cover').toBe(3)
  expect(adjust(rows, 1, 'bonus', 9)[1].bonus).toBe(3)
  expect(adjust(rows, 1, 'bonus', -1)[1].bonus).toBe(0)
})

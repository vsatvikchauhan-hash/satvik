export type Row = { cost: number; bonus: number; joker: number }

export const JOKERS = 5

export const tokensDue = (r: Row) => r.cost - r.bonus - r.joker

export function adjust(rows: Row[], index: number, key: 'bonus' | 'joker', delta: number): Row[] {
  const spareJokers = JOKERS - rows.reduce((n, r) => n + r.joker, 0)
  return rows.map((r, i) => {
    if (i !== index) return r
    if (key === 'joker') {
      return { ...r, joker: Math.max(0, Math.min(r.cost - r.bonus, r.joker + Math.min(delta, spareJokers))) }
    }
    // a bonus is permanent, so it hands a joker back instead of being blocked by it
    const bonus = Math.max(0, Math.min(r.cost, r.bonus + delta))
    return { ...r, bonus, joker: Math.min(r.joker, r.cost - bonus) }
  })
}

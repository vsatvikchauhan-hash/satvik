import { useState } from 'react'
import { tokenSrc } from './assets'
import { adjust, JOKERS, tokensDue, type Row } from './pay'

const COST = [
  { id: 'vinay', name: 'Vinay', cost: 5 },
  { id: 'vaiyavach', name: 'Vaiyavach', cost: 3 },
] as const

const fresh = (): Row[] => COST.map((c) => ({ cost: c.cost, bonus: 0, joker: 0 }))

function Stepper({ label, value, canAdd, locked, onChange }: {
  label: string
  value: number
  canAdd: boolean
  locked: boolean
  onChange: (delta: number) => void
}) {
  const less = !locked && value > 0
  const more = !locked && canAdd
  // aria-disabled keeps keyboard focus on the button when it reaches a limit
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span aria-hidden="true">{label.split(', ')[1]}</span>
      <button type="button" aria-label={`Remove: ${label}`} aria-disabled={!less} onClick={() => less && onChange(-1)}>−</button>
      <output>{value}</output>
      <button type="button" aria-label={`Add: ${label}`} aria-disabled={!more} onClick={() => more && onChange(1)}>+</button>
    </div>
  )
}

export function BuyDemo() {
  const [rows, setRows] = useState(fresh)
  const [bought, setBought] = useState(false)

  const jokers = rows.reduce((n, r) => n + r.joker, 0)
  const parts = COST.flatMap((c, i) => (tokensDue(rows[i]) ? [`${tokensDue(rows[i])} ${c.name}`] : []))
  if (jokers) parts.push(`${jokers} gold ${jokers === 1 ? 'joker' : 'jokers'}`)
  const bill = parts.length ? `You pay ${new Intl.ListFormat('en').format(parts)}.` : 'Your bonuses cover it all. This card costs you nothing.'

  return (
    <div className={bought ? 'buy is-bought' : 'buy'}>
      <figure className="buy-card">
        <img
          src="/assets/card-example.webp"
          alt="Development card costing 5 Vinay and 3 Vaiyavach"
          width="392"
          height="466"
          loading="lazy"
        />
        <figcaption>
          {bought
            ? 'Yours. It adds 2 prestige points and a permanent Vaiyavach bonus.'
            : 'Worth 2 prestige points. Gives a green Vaiyavach bonus.'}
        </figcaption>
      </figure>

      <div className="buy-desk">
        {COST.map((c, i) => {
          const row = rows[i]
          return (
            <div className="cost" key={c.id}>
              <h3>{c.cost} {c.name}</h3>
              <div className="slots" aria-hidden="true">
                {Array.from({ length: c.cost }, (_, s) => {
                  const state = s < row.bonus ? 'bonus' : s < row.bonus + row.joker ? 'joker' : 'pay'
                  return (
                    <span className={`slot is-${state}`} key={s} style={{ '--i': s + i * 5 } as React.CSSProperties}>
                      <img className="t-pay" src={tokenSrc(c.id)} alt="" width="360" height="360" loading="lazy" />
                      <img className="t-joker" src={tokenSrc('joker')} alt="" width="360" height="360" loading="lazy" />
                      <span className="t-bonus">Bonus</span>
                    </span>
                  )
                })}
              </div>
              <div className="steppers">
                <Stepper
                  label={`${c.name}, bonus cards`}
                  value={row.bonus}
                  canAdd={row.bonus < c.cost}
                  locked={bought}
                  onChange={(d) => setRows(adjust(rows, i, 'bonus', d))}
                />
                <Stepper
                  label={`${c.name}, gold jokers`}
                  value={row.joker}
                  canAdd={tokensDue(row) > 0 && jokers < JOKERS}
                  locked={bought}
                  onChange={(d) => setRows(adjust(rows, i, 'joker', d))}
                />
              </div>
            </div>
          )
        })}

        <p className="bill" aria-live="polite">
          {bought ? 'Paid. The tokens return to the table and a new card takes this place.' : bill}
        </p>
        <button
          type="button"
          className="btn btn-solid"
          onClick={() => { if (bought) setRows(fresh()); setBought(!bought) }}
        >
          {bought ? 'Start over' : 'Buy this card'}
        </button>
      </div>
    </div>
  )
}

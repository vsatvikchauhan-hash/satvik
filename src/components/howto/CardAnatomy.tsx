import { useState } from 'react'
import { tokenSrc } from './assets'

const PARTS = [
  { id: 'price', label: 'Price', text: 'Spend 5 Vinay and 3 Vaiyavach tokens to buy it.' },
  { id: 'points', label: 'Points', text: 'It is worth 2 prestige points.' },
  { id: 'bonus', label: 'Bonus', text: 'It gives you a Vaiyavach bonus for the rest of the game.' },
] as const

export function CardAnatomy() {
  const [part, setPart] = useState<(typeof PARTS)[number]['id']>('price')
  return (
    <div className={`anatomy shows-${part}`}>
      <div className="anatomy-card">
        <img src="/assets/card-example.webp" alt="Development card costing 5 Vinay and 3 Vaiyavach" width="392" height="466" />
        <b className="mark mark-points" aria-hidden="true">2</b>
        <img className="mark mark-bonus" src={tokenSrc('vaiyavach')} alt="" width="360" height="360" />
        <span className="mark mark-price" aria-hidden="true" />
      </div>
      <div>
        <fieldset className="tabs">
          <legend className="sr">Choose a part of the card</legend>
          {PARTS.map((p) => (
            <label key={p.id}>
              <input type="radio" name="part" checked={part === p.id} onChange={() => setPart(p.id)} />
              <span>{p.label}</span>
            </label>
          ))}
        </fieldset>
        <p className="say" aria-live="polite" key={part}>{PARTS.find((p) => p.id === part)!.text}</p>
      </div>
    </div>
  )
}

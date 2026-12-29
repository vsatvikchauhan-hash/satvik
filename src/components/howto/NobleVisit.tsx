import { useState } from 'react'
import { nameOf, tokenSrc, type TokenId } from './assets'

const NEEDS: TokenId[] = ['vaiyavach', 'vinay', 'saiyam']

export function NobleVisit() {
  const [owned, setOwned] = useState<TokenId[]>([])
  const visits = owned.length === NEEDS.length
  const left = NEEDS.filter((n) => !owned.includes(n)).map(nameOf)

  return (
    <div className={visits ? 'noble-demo is-visiting' : 'noble-demo'}>
      <img className="noble-tile" src="/assets/noble-1.webp" alt="Noble worth 3 points, asking for 3 bonuses each of Vaiyavach, Vinay and Saiyam" width="420" height="590" />
      <div>
        <ul>
          {NEEDS.map((id) => {
            const has = owned.includes(id)
            return (
              <li key={id}>
                <button type="button" aria-pressed={has} onClick={() => setOwned(has ? owned.filter((o) => o !== id) : [...owned, id])}>
                  <span className="minis" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} style={{ '--i': i } as React.CSSProperties}><img src={tokenSrc(id)} alt="" width="360" height="360" /></i>)}</span>
                  <span className="sr">Own </span>3 {nameOf(id)}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="say" aria-live="polite">{visits ? 'The noble visits. You gain 3 prestige points.' : `Tap to own ${new Intl.ListFormat('en').format(left)} bonuses.`}</p>
        <p className="quiet">Only cards you own count, not tokens in your hand.</p>
      </div>
    </div>
  )
}

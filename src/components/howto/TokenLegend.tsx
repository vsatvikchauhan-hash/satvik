import { useState } from 'react'
import { PRINCIPLES } from '../../content'
import { TOKENS, tokenSrc, type TokenId } from './assets'

export function TokenLegend() {
  const [id, setId] = useState<TokenId>('vinay')
  const p = PRINCIPLES.find((x) => x.id === id)

  return (
    <div className="legend">
      <fieldset>
        <legend className="sr">Choose a token</legend>
        {TOKENS.map((t) => (
          <label key={t.id}>
            <input type="radio" name="token" checked={id === t.id} onChange={() => setId(t.id)} />
            <img src={tokenSrc(t.id)} alt="" width="360" height="360" loading="lazy" />
            <span>{t.name}</span>
          </label>
        ))}
      </fieldset>

      <div className="legend-detail" aria-live="polite">
        <img key={id} src={tokenSrc(id)} alt="" width="360" height="360" loading="lazy" />
        {p ? (
          <div>
            <h3>{p.name}</h3>
            <p className="deva" lang="hi">{p.hindi}</p>
            <p className="lede">{p.meaning}</p>
            <p className="quiet">{p.colour} token</p>
          </div>
        ) : (
          <div>
            <h3>Gold joker</h3>
            <p className="lede">Stands in for any one colour.</p>
            <p className="quiet">The only way to get one is to reserve a card.</p>
          </div>
        )}
      </div>
    </div>
  )
}

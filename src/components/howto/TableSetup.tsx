import { useState } from 'react'
import { LEVELS } from '../../content'
import { TOKENS, tokenSrc } from './assets'

const PER_COLOUR = { 2: 4, 3: 5, 4: 7 } as const
type Players = keyof typeof PER_COLOUR

export function TableSetup() {
  const [players, setPlayers] = useState<Players>(3)
  const each = PER_COLOUR[players]
  const nobles = players + 1

  return (
    <div className="setup">
      <fieldset className="tabs">
        <legend>Players at the table</legend>
        {([2, 3, 4] as const).map((n) => (
          <label key={n}>
            <input type="radio" name="players" checked={players === n} onChange={() => setPlayers(n)} />
            <span>{n}</span>
          </label>
        ))}
      </fieldset>
      <p className="say" aria-live="polite">
        {players} players: {each} tokens of each colour, all 5 jokers, {nobles} nobles.
      </p>

      <div className="felt" aria-hidden="true">
        <div className="felt-nobles">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={i < nobles ? 'noble-slot' : 'noble-slot is-away'}>
              {i < 2 ? (
                <img src={`/assets/noble-${i + 1}.webp`} alt="" width="420" height="590" loading="lazy" />
              ) : (
                <span>3</span>
              )}
            </div>
          ))}
        </div>

        {[...LEVELS].reverse().map((l) => (
          <div className="felt-row" key={l.level}>
            <img src={l.img} alt="" width="500" height="705" loading="lazy" />
            {[0, 1, 2, 3].map((i) => <i key={i} style={{ '--i': i + l.level * 2 } as React.CSSProperties} />)}
          </div>
        ))}

        <div className="felt-tokens">
          {TOKENS.map((t) => {
            const count = t.id === 'joker' ? 5 : each
            return (
              <div key={t.id}>
                <div className="howto-stack">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <img
                      key={i}
                      className={i < count ? undefined : 'is-away'}
                      style={{ '--i': i } as React.CSSProperties}
                      src={tokenSrc(t.id)}
                      alt=""
                      width="360"
                      height="360"
                      loading="lazy"
                    />
                  ))}
                </div>
                <b>{count}</b>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

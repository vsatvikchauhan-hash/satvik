import { useState } from 'react'
import { PRINCIPLES, type Principle } from '../../content'
import { nameOf, tokenSrc, type TokenId } from './assets'

const ACTIONS = [
  { id: 'three', label: 'Take 3 different', hint: 'Choose three tokens, each a different colour.' },
  { id: 'two', label: 'Take 2 alike', hint: 'Choose one colour. It needs at least 4 tokens left.' },
  { id: 'reserve', label: 'Reserve a card', hint: 'Hold a card for later and take 1 gold joker.' },
  { id: 'buy', label: 'Buy a card', hint: 'Pay with tokens for a face-up card or one you reserved.' },
] as const
type Action = (typeof ACTIONS)[number]['id']

// an example table mid-game, with one colour running low
const BANK: Record<Principle['id'], number> = { vinay: 5, saiyam: 5, vaiyavach: 3, supatra: 5, shasan: 4 }

export function TurnDemo() {
  const [action, setAction] = useState<Action>('three')
  const [taken, setTaken] = useState<TokenId[]>([])
  const [held, setHeld] = useState<'face' | 'deck' | null>(null)
  const [message, setMessage] = useState('')

  const reset = () => { setTaken([]); setHeld(null); setMessage('') }

  const take = (id: Principle['id']) => {
    const name = nameOf(id)
    if (action === 'two') {
      if (taken.length) return setMessage('That is your whole turn. Start over to try another.')
      if (BANK[id] < 4) return setMessage(`Only ${BANK[id]} ${name} left. Taking two alike needs at least 4.`)
      setTaken([id, id])
      return setMessage(`You took 2 ${name}. Your turn is over.`)
    }
    if (taken.length === 3) return setMessage('That is your whole turn. Start over to try another.')
    if (taken.includes(id)) return setMessage(`You already have ${name}. All three must be different colours.`)
    const next = [...taken, id]
    setTaken(next)
    setMessage(next.length === 3
      ? `You took ${next.map(nameOf).join(', ')}. Your turn is over.`
      : `${name} taken. Choose ${3 - next.length} more.`)
  }

  const reserve = (from: 'face' | 'deck') => {
    if (held) return setMessage('That is your whole turn. Start over to try another.')
    setHeld(from)
    setTaken(['joker'])
    setMessage(from === 'face'
      ? 'Card reserved and 1 gold joker taken. A new card from the same deck replaces it.'
      : 'Top card reserved unseen, and 1 gold joker taken.')
  }

  const hint = ACTIONS.find((a) => a.id === action)!.hint

  return (
    <div className="turn">
      <fieldset className="tabs">
        <legend className="sr">Choose one action</legend>
        {ACTIONS.map((a) => (
          <label key={a.id}>
            <input type="radio" name="action" checked={action === a.id} onChange={() => { setAction(a.id); reset() }} />
            <span>{a.label}</span>
          </label>
        ))}
      </fieldset>

      <div className="turn-stage">
        <p className="hint">{hint}</p>

        {(action === 'three' || action === 'two') && (
          <div className="bank">
            {PRINCIPLES.map((p) => {
              const left = BANK[p.id] - taken.filter((t) => t === p.id).length
              return (
                <button type="button" key={p.id} onClick={() => take(p.id)} aria-label={`Take ${p.name}, ${left} left`}>
                  <img src={tokenSrc(p.id)} alt="" width="360" height="360" loading="lazy" />
                  <span>{p.name}</span>
                  <b>{left}</b>
                </button>
              )
            })}
          </div>
        )}

        {action === 'reserve' && (
          <div className="reserve">
            <button type="button" onClick={() => reserve('face')}>
              <img src="/assets/card-example.webp" alt="" width="392" height="466" loading="lazy" />
              <span>Reserve a face-up card</span>
            </button>
            <button type="button" onClick={() => reserve('deck')}>
              <img src="/assets/card-gyan.webp" alt="" width="500" height="705" loading="lazy" />
              <span>Reserve the unseen top card</span>
            </button>
          </div>
        )}

        {action === 'buy' && (
          <p><a className="btn" href="#bonuses">Try buying a card</a></p>
        )}

        {action !== 'buy' && (
          <>
            <div className="hand">
              <span>Your hand</span>
              <div aria-hidden="true">
                {held === 'face' && <img className="in card" src="/assets/card-example.webp" alt="" width="392" height="466" />}
                {held === 'deck' && <img className="in card" src="/assets/card-gyan.webp" alt="" width="500" height="705" />}
                {taken.map((id, i) => (
                  <img className="in" key={`${id}${i}`} src={tokenSrc(id)} alt="" width="360" height="360" />
                ))}
              </div>
              <button type="button" className="text-btn" onClick={reset}>Start over</button>
            </div>
            <p className="say" aria-live="polite">{message}</p>
          </>
        )}
      </div>
    </div>
  )
}

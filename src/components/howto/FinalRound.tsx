import { useState } from 'react'

// an example ending: the player who reaches 15 first is not the one who wins
const SEATS = [
  { name: 'Player 1', before: 13, after: 13 },
  { name: 'Player 2', before: 12, after: 15 },
  { name: 'Player 3', before: 11, after: 14 },
  { name: 'Player 4', before: 13, after: 17 },
]
const SAY = [
  'Example: player 1 started the game. It is player 2’s turn.',
  'Player 2 reaches 15. The final round is on.',
  'Player 3 still has a turn: 14 points.',
  'Player 4 plays last and finishes on 17.',
  'Everyone has had the same number of turns. Player 4 wins.',
]

export function FinalRound() {
  const [t, setT] = useState(0)
  const done = t === SAY.length - 1
  return (
    <div className="final-round">
      <ol>
        {SEATS.map((s, i) => {
          const played = i === 0 || i <= t
          return (
            <li key={s.name} className={`${i === t && !done ? 'is-playing' : ''} ${done && i === 3 ? 'is-winner' : ''}`}>
              <b key={String(played)}>{played ? s.after : s.before}</b>
              <span>{s.name}</span>
            </li>
          )
        })}
      </ol>
      <p className="say" aria-live="polite">{SAY[t]}</p>
      <button type="button" className="btn" onClick={() => setT(done ? 0 : t + 1)}>{done ? 'Play it again' : t === 3 ? 'Count the points' : 'Play the next turn'}</button>
    </div>
  )
}

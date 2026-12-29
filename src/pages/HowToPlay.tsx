import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Link } from 'react-router'
import { BuyLink } from '../components/Chrome'
import { BuyDemo } from '../components/howto/BuyDemo'
import { CardAnatomy } from '../components/howto/CardAnatomy'
import { FinalRound } from '../components/howto/FinalRound'
import { NobleVisit } from '../components/howto/NobleVisit'
import { TableSetup } from '../components/howto/TableSetup'
import { TokenLegend } from '../components/howto/TokenLegend'
import { TurnDemo } from '../components/howto/TurnDemo'
import './HowToPlay.css'

const STEPS: { id: string; tab: string; title: string; line: string; Demo?: ComponentType }[] = [
  { id: 'overview', tab: 'The game', title: 'Race to 15 points', line: 'Collect tokens, buy cards, and let the cards you own help pay for the next ones.' },
  { id: 'table', tab: 'Table', title: 'Set the table', line: 'Four cards face up from each deck. The youngest player starts.', Demo: TableSetup },
  { id: 'tokens', tab: 'Tokens', title: 'Tokens are what you spend', line: 'Five principles and a gold joker. Pick one up.', Demo: TokenLegend },
  { id: 'cards', tab: 'Cards', title: 'Read a card', line: 'Every development card tells you three things.', Demo: CardAnatomy },
  { id: 'turn', tab: 'Your turn', title: 'One action a turn', line: 'Hold at most 10 tokens and 3 reserved cards. Try each action.', Demo: TurnDemo },
  { id: 'bonuses', tab: 'Bonuses', title: 'Cards make cards cheaper', line: 'Each card you own counts as one token of its colour, on every purchase.', Demo: BuyDemo },
  { id: 'nobles', tab: 'Nobles', title: 'Nobles come to you', line: 'Own the bonuses a noble asks for and it visits at once.', Demo: NobleVisit },
  { id: 'winning', tab: 'Winning', title: 'Finish the round', line: 'Reaching 15 starts the final round. Play it out and see.', Demo: FinalRound },
]

const RULES = [
  ['Players', '2 to 4, clockwise from the youngest.'],
  ['Tokens', '4 of each colour for 2 players, 5 for 3, 7 for 4. Always 5 jokers.'],
  ['Nobles', 'One more than the number of players. 3 points each.'],
  ['A turn', 'Take 3 different, take 2 alike (4 or more left), reserve, or buy.'],
  ['Reserving', 'Take 1 gold joker if any are left. Hold up to 3 cards.'],
  ['Limit', '10 tokens at the end of your turn, jokers included.'],
  ['The end', 'Someone reaches 15. Finish the round. Most points wins.'],
  ['A tie', 'Fewest development cards bought wins.'],
]

export function HowToPlay() {
  const [at, setAt] = useState(0)
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // this page loads late, so the browser has already given up on a #link
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    const steps = [...page.current!.querySelectorAll('.step')]
    const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return
      e.target.classList.add('is-in')
      setAt(steps.indexOf(e.target))
    }), { rootMargin: '-45% 0px -45% 0px' })
    steps.forEach((step) => seen.observe(step))
    return () => seen.disconnect()
  }, [])

  return (
    <div className="howto" ref={page}>
      {STEPS.map(({ id, title, line, Demo }, i) => {
        const Title = i === 0 ? 'h1' : 'h2'
        return (
          <section className={`step step-${id}`} id={id} key={id} aria-labelledby={`${id}-title`} data-buys={id === 'winning' || undefined}>
            <div className="step-copy">
              <Title id={`${id}-title`}>{i === 0 && <span className="sr">How to play: </span>}{title}</Title>
              <p className="lede">{line}</p>
              {id === 'winning' && (
                <>
                  <div className="actions"><BuyLink /><Link to="/">Back to the table</Link></div>
                  <details className="rules">
                    <summary>All the rules on one card</summary>
                    <dl>{RULES.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  </details>
                </>
              )}
            </div>
            {Demo ? <div className="step-demo"><Demo /></div> : (
              <picture className="step-set">
                <source media="(max-aspect-ratio: 1/1)" srcSet="/assets/still-hero-tall.webp" />
                <img src="/assets/still-hero.webp" alt="The REAL DIAMOND box with its cards, tokens and noble tiles laid out on a table" />
              </picture>
            )}
          </section>
        )
      })}

      <nav className="step-nav" aria-label="Tutorial steps">
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.id} className={i <= at ? 'is-done' : undefined}>
              <a href={`#${s.id}`} aria-current={i === at ? 'step' : undefined}>{s.tab}</a>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  )
}

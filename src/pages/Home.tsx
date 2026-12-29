import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { MRP } from '../../shared/offer'
import { BuyLink, priceNow, Wordmark } from '../components/Chrome'
import { ENQUIRY_URL, PRINCIPLES } from '../content'
import { SCENES } from '../scene/scenes'
import type { World } from '../scene/world'
import './Home.css'

const LEVEL_NAMES = ['Samyak Jnana', 'Samyak Darshan', 'Samyak Charitra']

function canRender3d() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

/** Letters that the timeline reveals one by one. Screen readers get the whole phrase. */
function Typed({ text, className }: { text: string; className: string }) {
  return (
    <span className={`typed ${className}`}>
      <span className="sr">{text}</span>
      <span aria-hidden="true">{[...text].map((c, i) => <i key={i}>{c}</i>)}</span>
    </span>
  )
}

/** One stop on the table. `still` is the picture used when 3D is off. */
function Scene({ name, buys, label, children }: { name: keyof typeof SCENES; buys?: boolean; label: string; children: React.ReactNode }) {
  return (
    <section className={`scene scene-${name}`} style={{ '--len': SCENES[name] } as CSSProperties} aria-label={label} data-buys={buys || undefined}>
      {name !== 'five' && (
        <picture className="still">
          <source media="(max-aspect-ratio: 1/1)" srcSet={`/assets/still-${name}-tall.webp`} />
          <img src={`/assets/still-${name}.webp`} alt="" loading="lazy" />
        </picture>
      )}
      <div className="frame">{children}</div>
    </section>
  )
}

let introSeen = false

export function Home() {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const counter = useRef<HTMLSpanElement>(null)
  const gemList = useRef<HTMLUListElement>(null)
  const world = useRef<World | null>(null)
  const [film, setFilm] = useState(canRender3d)
  const [portrait, setPortrait] = useState(() => window.matchMedia('(max-aspect-ratio: 1/1)').matches)
  const [chosen, setChosen] = useState(0)
  const [opened, setOpened] = useState(introSeen)
  const { unitPrice, freeDelivery } = priceNow()

  useEffect(() => {
    const shape = window.matchMedia('(max-aspect-ratio: 1/1)')
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onShape = () => setPortrait(shape.matches)
    const onMotion = () => setFilm(canRender3d())
    shape.addEventListener('change', onShape)
    motion.addEventListener('change', onMotion)
    return () => { shape.removeEventListener('change', onShape); motion.removeEventListener('change', onMotion) }
  }, [])

  useEffect(() => {
    if (!film) return
    let gone = false
    let undo = () => {}
    ;(async () => {
      const [{ createWorld }, { buildFilm }, { gsap }] = await Promise.all([import('../scene/world'), import('../scene/film'), import('gsap')])
      await document.fonts.ready
      if (gone || !canvas.current || !root.current) return

      const open = () => {
        if (gone) return
        const tl = gsap.timeline({ onUpdate: w.touch, onComplete: () => { introSeen = true; setOpened(true) } })
        if (introSeen) { tl.fromTo(w.intro, { light: 0 }, { light: 1, duration: 0.7, ease: 'power2.out' }); return }
        const mark = root.current!.querySelector('.curtain-mark')
        tl.fromTo(w.intro, { light: 0, beam: 0, push: 0.22 }, { beam: 1, duration: 0.9, ease: 'power2.inOut' })
          .to(mark, { opacity: 0, scale: 1.05, duration: 0.8, ease: 'power2.in' }, 0.75)
          .to(w.intro, { light: 1, duration: 2, ease: 'power2.inOut' }, 0.95)
          .to(w.intro, { push: 0, duration: 2.6, ease: 'power3.out' }, 0.95)
          .to(w.intro, { beam: 0, duration: 1.3, ease: 'power1.inOut' }, 1.5)
          .fromTo('.hero-copy', { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'power2.out' }, 1.9)
      }
      const w = createWorld(canvas.current, portrait, open)
      w.intro.light = 0
      world.current = w

      const trigger = buildFilm(w, root.current, (n) => { if (counter.current) counter.current.textContent = String(n) })
      const seat = () => {
        const spots = w.gemSpots()
        ;[...(gemList.current?.children ?? [])].forEach((el, i) => {
          const s = spots[i]
          ;(el as HTMLElement).style.cssText = `left:${s.x * 100}%;top:${s.y * 100}%;width:${s.r * 200}vw`
        })
      }
      w.watchers.add(seat)
      gsap.ticker.add(w.frame)
      window.addEventListener('resize', w.resize)
      undo = () => {
        gsap.ticker.remove(w.frame)
        window.removeEventListener('resize', w.resize)
        trigger.animation?.revert()
        trigger.kill()
        gsap.killTweensOf(w.intro)
        w.dispose()
        world.current = null
      }
    })().catch((error) => {
      console.error('3D scene unavailable, showing the still version', error)
      if (!gone) setFilm(false)
    })
    return () => { gone = true; undo() }
  }, [film, portrait])

  // The chosen token lifts out of the rail and turns to the light
  useEffect(() => {
    if (!film) return
    let live = true
    import('gsap').then(({ gsap }) => {
      const w = world.current
      if (!live || !w) return
      w.gems.forEach((g, i) => gsap.to(g, { lift: i === chosen ? 1 : 0, turn: i === chosen ? 0.3 : 0, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: w.touch }))
    })
    return () => { live = false }
  }, [chosen, film, opened, portrait])

  const principle = PRINCIPLES[chosen]

  return (
    <div ref={root} className={film ? 'film' : 'film is-still'}>
      {film && (
        // a new canvas per camera set: a disposed WebGL context cannot be reused
        <div className="stage" key={portrait ? 'tall' : 'wide'} aria-hidden="true"><canvas ref={canvas} /></div>
      )}
      {film && !opened && (
        <div className="curtain" aria-hidden="true"><p className="curtain-mark"><Wordmark /></p></div>
      )}

      <Scene name="hero" label="REAL DIAMOND" buys>
        <div className="hero-copy">
          <h1>Real Diamond</h1>
          <div className="hero-foot">
            <p className="lede">A strategy card game for 2 to 4 players.</p>
            <div className="actions"><BuyLink /><Link to="/how-to-play">How to play</Link></div>
          </div>
        </div>
      </Scene>

      <Scene name="deck" label="Ninety development cards">
        <div className="deck-copy">
          <p className="count"><span ref={counter} aria-hidden="true">{film ? 0 : 90}</span> <span className="sr">90</span><small>cards</small></p>
          <p className="deck-line lede">40 at level one, 30 at level two, 20 at level three.</p>
        </div>
      </Scene>

      <Scene name="three" label="Three principles">
        <h2 className="phrases">
          {LEVEL_NAMES.map((n, i) => <Typed key={n} text={n} className={`phrase phrase-${i + 1}`} />)}
        </h2>
      </Scene>

      <Scene name="five" label="Five principles">
        <ul className="gems" ref={gemList}>
          {PRINCIPLES.map((p, i) => (
            <li key={p.id}>
              <button
                type="button" className="gem" aria-pressed={i === chosen} aria-label={`${p.name}, ${p.colour.toLowerCase()} token`}
                onClick={() => setChosen(i)} onFocus={() => setChosen(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setChosen(i)}
              >
                <img src={`/assets/token-${p.id}.webp`} alt="" width="360" height="360" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
        <div className="five-copy" aria-live="polite">
          <h2 key={principle.id}>{principle.name} <span lang="hi">{principle.hindi}</span></h2>
          <p className="lede">{principle.meaning}</p>
          <p className="quiet">Gold tokens are jokers.</p>
        </div>
      </Scene>

      <Scene name="fifteen" label="Fifteen points">
        <div className="fifteen-copy">
          <h2>First to 15 starts the final round</h2>
          <p className="lede">Finish the round. The highest score wins.</p>
        </div>
      </Scene>

      <Scene name="offer" label="Launch offer" buys>
        <div className="offer-copy">
          <p className="price">
            {freeDelivery && <span className="mrp"><span className="sr">MRP </span>₹{MRP}<span className="mrp-line" /></span>}
            <span className="now"><span className="sr">{freeDelivery ? 'Launch price ' : 'Price '}</span>₹{unitPrice}</span>
          </p>
          <div className="offer-facts">
            {freeDelivery ? (
              <><p>Save ₹{MRP - unitPrice}</p><p>Free delivery</p><p className="quiet">Until 31 January 2027</p></>
            ) : <p className="quiet">We confirm the delivery charge before dispatch.</p>}
          </div>
          <div className="offer-buy">
            <div className="actions"><BuyLink /></div>
            <p className="quiet">Tell us where to deliver, then {freeDelivery ? `pay ₹${unitPrice} on Razorpay` : 'we confirm the total'}.</p>
          </div>
        </div>
      </Scene>

      <Scene name="shreni" label="SHRENI 14">
        <div className="shreni-copy">
          <h2><Typed text="SHRENI 14" className="shreni-title" /></h2>
          <div className="shreni-note">
            <p className="lede">The next game from <Wordmark />.</p>
            <p><a href="https://www.instagram.com/kal_aakruti/" target="_blank" rel="noreferrer">Follow for news</a></p>
          </div>
        </div>
      </Scene>

      <Scene name="final" label="Buy REAL DIAMOND" buys>
        <div className="final-copy">
          <h2><span>More than a game.</span> <span>A reason to come together.</span></h2>
          <div className="actions"><BuyLink /><Link to="/how-to-play">How to play</Link><a href={ENQUIRY_URL}>Email us</a></div>
        </div>
      </Scene>
    </div>
  )
}

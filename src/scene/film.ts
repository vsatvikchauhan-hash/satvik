import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SCENES } from './scenes'
import { PLACE, type World } from './world'

gsap.registerPlugin(ScrollTrigger)

type SceneName = keyof typeof SCENES
const START = (() => {
  let at = 0
  return Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, (at += v) - v])) as Record<SceneName, number>
})()
const END = Object.values(SCENES).reduce((a, b) => a + b) - 100

type Shot = { p: [number, number, number]; t: [number, number, number]; f: number; o?: [number, number] }
/** x is relative to the scene's place on the table. [wide screen, phone] */
const SHOTS: Record<string, [keyof typeof PLACE, Shot, Shot]> = {
  open: ['hero', { p: [-0.9, 5.0, 12.4], t: [0, 0.2, 0], f: 36, o: [0, 0.13] }, { p: [0.5, 10.4, 12.6], t: [0, 0, 0.2], f: 48, o: [0, 0.07] }],
  near: ['hero', { p: [2.6, 2.5, 7.2], t: [0.2, 0.55, -0.4], f: 34, o: [0.02, 0] }, { p: [1.6, 4.6, 8.6], t: [0.3, 0.3, 0], f: 48 }],
  deckLow: ['deck', { p: [8.4, 3.0, 11.6], t: [-0.5, 0.9, 2.6], f: 35, o: [0.13, 0.04] }, { p: [6.8, 4.6, 12.8], t: [-0.3, 0.9, 2.8], f: 46, o: [0, 0.12] }],
  deckHigh: ['deck', { p: [8.0, 4.3, 10.6], t: [-0.5, 1.1, 2.6], f: 35, o: [0.13, 0.04] }, { p: [6.8, 5.6, 12.4], t: [-0.3, 1.0, 2.8], f: 46, o: [0, 0.12] }],
  deckHero: ['deck', { p: [-2.9, 2.5, 7.6], t: [0, 0.72, 1.9], f: 33, o: [0.14, 0.03] }, { p: [-3, 4.2, 10.6], t: [0, 0.7, 1.9], f: 42, o: [0, 0.08] }],
  three: ['deck', { p: [0, 8.2, 8.0], t: [0, 0.2, 1.9], f: 40, o: [0, 0.14] }, { p: [0, 12.6, 12.2], t: [0, 0.2, 1.9], f: 50, o: [0, 0.1] }],
  five: ['five', { p: [-1.2, 1.9, 10.4], t: [0, 0.95, 1], f: 38, o: [0, -0.07] }, { p: [-0.6, 3.6, 17.2], t: [0, 1.35, 0.8], f: 36, o: [0, -0.1] }],
  fiveEnd: ['five', { p: [1.2, 1.7, 9.9], t: [0, 0.95, 1], f: 38, o: [0, -0.07] }, { p: [0.6, 3.3, 16.6], t: [0, 1.35, 0.8], f: 36, o: [0, -0.1] }],
  fifteen: ['fifteen', { p: [-1.6, 1.3, 13], t: [0, 2.0, 0], f: 34, o: [0, -0.07] }, { p: [-0.8, 2.6, 17.5], t: [0, 2.9, 0], f: 40, o: [0, -0.1] }],
  fifteenEnd: ['fifteen', { p: [0, 1.7, 11], t: [0, 2.0, 0], f: 34, o: [0, -0.07] }, { p: [0, 2.8, 16.4], t: [0, 2.9, 0], f: 40, o: [0, -0.1] }],
  offer: ['offer', { p: [-3.6, 1.8, 13.2], t: [0, 1.5, 0.6], f: 36, o: [0.2, 0.02] }, { p: [-1.6, 3.2, 18.6], t: [0, 1.5, 0.6], f: 44, o: [0, -0.19] }],
  offerEnd: ['offer', { p: [-1.4, 2.0, 12.3], t: [0, 1.5, 0.6], f: 36, o: [0.2, 0.02] }, { p: [0.5, 3.2, 17.4], t: [0, 1.5, 0.6], f: 44, o: [0, -0.19] }],
  shreni: ['shreni', { p: [0, 3.2, 12.5], t: [0, 2.2, 0], f: 36 }, { p: [0, 3.6, 13.5], t: [0, 2.6, 0], f: 44 }],
  final: ['final', { p: [0.2, 8.2, 13], t: [0, 0, 0], f: 38, o: [0, 0.2] }, { p: [0.5, 11, 13], t: [0, 0, 0.2], f: 48, o: [0, 0.17] }],
}

const ROOM = { oxblood: { r: 0.019, g: 0.0028, b: 0.0042 }, amber: { r: 0.014, g: 0.0048, b: 0.002 }, night: { r: 0.0032, g: 0.004, b: 0.011 }, black: { r: 0.0035, g: 0.002, b: 0.0018 } }

function shot(name: string, portrait: boolean) {
  const [place, wide, tall] = SHOTS[name]
  const s = portrait ? tall : wide, x = PLACE[place]
  return { px: x + s.p[0], py: s.p[1], pz: s.p[2], tx: x + s.t[0], ty: s.t[1], tz: s.t[2], fov: s.f, ox: s.o?.[0] ?? 0, oy: s.o?.[1] ?? 0 }
}

/** The whole homepage as one timeline, measured in the same units as the page's height. */
export function buildFilm(world: World, root: HTMLElement, onCount: (n: number) => void) {
  const { S, portrait } = world
  const q = gsap.utils.selector(root)
  const tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate() { world.touch(); onCount(world.landed()) } })
  const cam = (name: string, at: number, duration: number, extra: object = {}, ease = 'sine.inOut') =>
    tl.to(S, { ...shot(name, portrait), ...extra, duration, ease }, at)
  const show = (sel: string, at: number, duration = 18) =>
    tl.fromTo(q(sel), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration, ease: 'power2.out', stagger: 6 }, at)
  const hide = (sel: string, at: number, duration = 16) => tl.to(q(sel), { opacity: 0, y: -26, duration, ease: 'power1.in' }, at)
  /** Links must not take focus while they are invisible. */
  const live = (sel: string, from: number, to?: number) => {
    tl.set(q(sel), { visibility: 'visible' }, from)
    if (to) tl.set(q(sel), { visibility: 'hidden' }, to)
  }
  const type = (sel: string, at: number, duration: number) => {
    const chars = q(`${sel} i`)
    const step = duration / chars.length
    tl.fromTo(chars, { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: step }, at)
    // each letter carries the cursor until the next one lands; the last keeps it a moment longer
    chars.forEach((c, i) => tl.fromTo(c, { '--cursor': 1 }, { '--cursor': 0, duration: 0.01 }, at + step * (i + 1) + (i === chars.length - 1 ? 14 : 0)))
  }

  Object.assign(S, shot('open', portrait), { lx: PLACE.hero, lz: 0, ...ROOM.oxblood })

  // 1. The table
  let t = START.hero
  cam('near', t, 125, {}, 'sine.inOut')
  hide('.hero-copy h1', t + 40, 40)
  hide('.hero-foot', t + 40, 30)
  live('.hero-copy a', t, t + 86)

  // 2. Ninety cards
  t = START.deck
  cam('deckLow', t - 75, 95, { lx: PLACE.deck, lz: 1.9, kx: -3.5, kz: 6, ...ROOM.oxblood })
  tl.to(S, { deck: 1, duration: 330 }, t + 5)
  cam('deckHigh', t + 25, 215)
  cam('deckHero', t + 245, 120)
  show('.count', t + 8)
  show('.deck-line', t + 330)
  hide('.count, .deck-line', t + 378, 14)

  // 3. The deck parts into the three principles
  t = START.three
  cam('three', t - 90, 100, { kx: -2, ky: 10, kz: 5, ...ROOM.amber })
  tl.to(S, { lift: 1, duration: 34, ease: 'power2.inOut' }, t - 20)
  tl.to(S, { gyan: 1, duration: 40, ease: 'power2.inOut' }, t + 8)
  type('.phrase-1', t + 22, 46)
  tl.to(S, { lower: 1, duration: 34, ease: 'power2.inOut' }, t + 58)
  tl.to(S, { charitra: 1, duration: 58, ease: 'power1.inOut' }, t + 94)
  type('.phrase-2', t + 90, 46)
  type('.phrase-3', t + 154, 48)
  hide('.phrases', t + 232, 16)

  // 4. Five principles
  t = START.five
  cam('five', t - 86, 96, { lx: PLACE.five, lz: 1, kx: -3, ky: 7, kz: 7, rim: 1.5, ...ROOM.black })
  cam('fiveEnd', t + 20, 170, {}, 'none')
  show('.five-copy', t)
  live('.gem', t, t + 178)
  hide('.five-copy', t + 178)

  // 5. Fifteen
  t = START.fifteen
  cam('fifteen', t - 86, 90, { lx: PLACE.fifteen, lz: 0.4, kx: -5, ky: 6, kz: 8, key: 0.05, rim: 0.8, env: 0.08, ...ROOM.oxblood })
  tl.to(S, { left: 1, duration: 85 }, t)
  tl.to(S, { right: 1, duration: 85 }, t + 22)
  tl.to(S, { key: 1.25, env: 1.5, kx: 3, num: 1, duration: 75, ease: 'power2.inOut' }, t + 78)
  cam('fifteenEnd', t + 20, 170)
  show('.fifteen-copy > *', t + 128)
  hide('.fifteen-copy', t + 216)

  // 6. The offer
  t = START.offer
  cam('offer', t - 86, 92, { lx: PLACE.offer, lz: 0.8, kx: -4, ky: 7, kz: 7, key: 1, rim: 1.3, env: 1, ...ROOM.night })
  cam('offerEnd', t + 10, 240, {}, 'none')
  if (q('.mrp').length) {
    tl.fromTo(q('.mrp'), { opacity: 0, yPercent: 14 }, { opacity: 1, yPercent: 0, duration: 24, ease: 'power2.out' }, t - 4)
    tl.fromTo(q('.mrp-line'), { scaleX: 0 }, { scaleX: 1, duration: 30, ease: 'power2.inOut' }, t + 36)
    tl.to(q('.mrp'), { opacity: 0.55, scale: 0.3, yPercent: -62, duration: 34, ease: 'power2.inOut' }, t + 78)
    tl.fromTo(q('.now'), { opacity: 0, scale: 1.16, yPercent: 26 }, { opacity: 1, scale: 1, yPercent: 0, duration: 40, ease: 'power3.out' }, t + 92)
  } else show('.now', t - 4)
  show('.offer-facts > *', t + 134)
  show('.offer-buy', t + 160)
  live('.offer-buy a', t + 160, t + 262)
  hide('.offer-copy', t + 248, 14)

  // 7. SHRENI 14: one empty pool of light
  t = START.shreni
  cam('shreni', t - 88, 96, { lx: PLACE.shreni, lz: 0, kx: 0.01, ky: 10, kz: 0.3, key: 0.75, rim: 0, env: 0.12, beam: 1, ...ROOM.black })
  type('.shreni-title', t, 44)
  show('.shreni-note', t + 48)
  live('.shreni-note a', t + 48, t + 124)
  hide('.shreni-copy', t + 110, 14)

  // 8. Back to a full table
  t = START.final
  cam('final', t - 90, 100, { lx: PLACE.final, lz: 0, kx: -4, ky: 9, kz: 5, key: 1, rim: 1, env: 1, beam: 0, ...ROOM.oxblood })
  show('.final-copy > *', t + 4, 22)
  live('.final-copy a', t + 4)
  tl.set({}, {}, END)

  return ScrollTrigger.create({ animation: tl, trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.8 })
}

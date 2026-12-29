import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { FIFTEEN } from './fifteen'

/*
 * One long walnut table. Every scene of the homepage is a place along it, so the camera travels
 * instead of cutting. Sizes keep the real product's proportions: the box is 6 units wide.
 */
export const PLACE = { hero: 0, deck: 16, five: 34, fifteen: 50, offer: 66, shreni: 80, final: 96 }

const CARD = { w: 1.93, h: 2.72, t: 0.0135 }
const TOKEN = { r: 0.51, t: 0.1 }
const TABLE_FRONT = 4.2
const COUNTS = [40, 30, 20]
export const DECK_SIZE = 90
/** Cards in the air at once. Below 1 / 0.27 they would touch on the way up. */
const FLIGHT = 3.4
const TOKEN_IDS = ['vinay', 'saiyam', 'vaiyavach', 'supatra', 'shasan']

/** Everything the scroll timeline may change. */
export const makeState = () => ({
  px: 0, py: 3, pz: 12, tx: 0, ty: 0, tz: 0, fov: 34, ox: 0, oy: 0,
  lx: 0, lz: 0, kx: -4, ky: 9, kz: 5, key: 1, rim: 1, env: 1, beam: 0,
  r: 0.05, g: 0.016, b: 0.02,
  deck: 0, lift: 0, gyan: 0, lower: 0, charitra: 0,
  left: 0, right: 0, num: 0,
})
export type State = ReturnType<typeof makeState>

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => v * v * (3 - 2 * v)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

export function createWorld(canvas: HTMLCanvasElement, portrait: boolean, onReady: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const background = new THREE.Color()
  scene.background = background
  const fog = new THREE.Fog(0, portrait ? 17 : 11, portrait ? 32 : 24)
  fog.color = background // shared, so the far end of the table always melts into the room
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60)
  const S = makeState()
  /** The opening light, kept apart from the scroll state so the two never fight. */
  const intro = { light: 1, beam: 0, push: 0 }

  const manager = new THREE.LoadingManager(() => { dirty = true; onReady() })
  manager.onError = (url) => console.error(`Artwork failed to load: ${url}`)
  const loader = new THREE.TextureLoader(manager)
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const tex = (name: string, colour = true) => {
    const t = loader.load(`/assets/${name}.webp`)
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = aniso
    return t
  }
  const tiled = (name: string, x: number, y: number, colour = true) => {
    const t = tex(name, colour)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(x, y)
    return t
  }

  // Studio: a dark room with softboxes, used only for reflections
  {
    const room = new THREE.Scene()
    const panel = (w: number, h: number, c: number, i: number, p: [number, number, number]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
      m.position.set(...p); m.lookAt(0, 0, 0); room.add(m)
    }
    room.background = new THREE.Color(0x0b0605)
    panel(7, 1.6, 0xffd9a0, 9, [-6, 6, 3]); panel(1.2, 8, 0xffb870, 5, [8, 2, 1]); panel(9, 1, 0xff9a66, 3, [0, 4, -9]); panel(4, 4, 0xfff0d8, 1.6, [2, 9, 2])
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(room, 0.03).texture
    pmrem.dispose()
  }

  const key = new THREE.SpotLight(0xffdcb0, 0, 0, 0.62, 0.75, 1.6)
  key.castShadow = true
  key.shadow.mapSize.setScalar(portrait ? 1024 : 2048)
  key.shadow.camera.near = 3
  key.shadow.camera.far = 24
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.012
  key.shadow.radius = 5
  const rim = new THREE.SpotLight(0xff9b5e, 0, 0, 0.8, 1, 1.6)
  scene.add(key, key.target, rim, rim.target)

  // The visible shaft of light used in the opening and for SHRENI 14
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(3.1, 11, 48, 1, true),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying vec2 v; varying vec3 n; varying vec3 e; void main(){ v=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform float power; varying vec2 v; varying vec3 n; varying vec3 e; void main(){ float f=pow(abs(dot(n,e)),2.2); gl_FragColor=vec4(vec3(1.,.78,.5)*f*pow(v.y,1.4)*power, 1.); }',
    }),
  )
  scene.add(beam)

  // ---- materials
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a15a, metalness: 1, roughness: 0.27 })
  const brass = new THREE.MeshStandardMaterial({ color: 0x9c7a42, metalness: 1, roughness: 0.42 })
  const leatherBump = (x: number, y: number) => tiled('leather', x, y, false)
  const leather = (color: number, x: number, y: number) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.62, bumpMap: leatherBump(x, y), bumpScale: 1.6 })

  // ---- geometry helpers
  /** A flat printed piece lying in the XY plane, face towards +z, resting on z = 0. */
  function slab(shape: THREE.Shape, w: number, h: number, t: number, bevel: number, inset = 1, curveSegments = 5) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: t - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments })
    g.translate(0, 0, bevel)
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) / w) * inset + 0.5, (p.getY(i) / h) * inset + 0.5)
    return g
  }
  const rounded = (w: number, h: number, r: number) => {
    const s = new THREE.Shape(), x = w / 2, y = h / 2
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
    s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
    return s
  }
  const disc = new THREE.Shape(); disc.absarc(0, 0, TOKEN.r, 0, Math.PI * 2, false)

  const cardGeo = slab(rounded(CARD.w, CARD.h, 0.12), CARD.w, CARD.h, CARD.t, 0.002)
  const nobleGeo = slab(rounded(2.05, 2.88, 0.13), 2.05, 2.88, 0.07, 0.012, 0.985)
  const tokenGeo = slab(disc, TOKEN.r * 2, TOKEN.r * 2, TOKEN.t, 0.028, 0.965, 40)

  const paper = new THREE.MeshStandardMaterial({ color: 0xe9ddc6, roughness: 0.85 })
  const printed = (name: string, gloss = 0.4) => new THREE.MeshPhysicalMaterial({ map: tex(name), roughness: 0.7, clearcoat: gloss * 0.55, clearcoatRoughness: 0.42 })
  const backs = ['card-gyan', 'card-darshan', 'card-charitra'].map((n) => printed(n, 0.3))
  const nobleFaces = ['noble-1', 'noble-2'].map((n) => printed(n, 0.35))
  const tokenFaces = [...TOKEN_IDS, 'joker'].map((n) => printed(`token-${n}`, 1))
  const tokenEdge = new THREE.MeshStandardMaterial({ color: 0xb39b74, roughness: 0.5 })

  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], p: [number, number, number], rot: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(...p); mesh.rotation.set(...rot, 'YXZ')
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const FLAT = -Math.PI / 2

  // ---- table
  {
    const L = 190, D = 16
    const top = new THREE.MeshPhysicalMaterial({ map: tiled('walnut', L / 15, D / 7.5), bumpMap: tiled('walnut', L / 15, D / 7.5, false), bumpScale: 0.8, color: 0xa89a92, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.5 })
    const edge = new THREE.MeshStandardMaterial({ map: tiled('walnut', L / 15, 0.12), roughness: 0.5 })
    const m = add(scene, new THREE.BoxGeometry(L, 0.7, D), [edge, edge, top, edge, edge, edge], [48, -0.35, TABLE_FRONT - D / 2])
    m.castShadow = false
    add(scene, new THREE.BoxGeometry(L, 0.012, 0.05), brass, [48, 0.004, TABLE_FRONT - 0.28]).castShadow = false
  }

  /** A leather playing mat with an inlaid gold line. */
  function mat(x: number, z: number, w: number, d: number, color: number) {
    const g = slab(rounded(w, d, 0.3), w, d, 0.06, 0.02)
    add(scene, g, leather(color, w / 2.2, d / 2.2), [x, 0, z], [FLAT, 0, 0])
    const outer = rounded(w - 0.5, d - 0.5, 0.16)
    outer.holes.push(new THREE.Path(rounded(w - 0.56, d - 0.56, 0.14).getPoints(5)))
    const line = add(scene, new THREE.ShapeGeometry(outer, 6), gold, [x, 0.064, z], [FLAT, 0, 0])
    line.castShadow = false
  }

  // ---- the full set, laid out as it is played
  const boxGeo = new RoundedBoxGeometry(6, 0.95, 3.15, 3, 0.05)
  const side = printed('box-side', 0.7), ink = new THREE.MeshPhysicalMaterial({ color: 0x10142a, roughness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.3 })
  const lid = printed('box-lid', 0.8)
  const boxSkin = [ink, ink, lid, ink, side, side]

  function pile(parent: THREE.Object3D, i: number, x: number, z: number, n: number) {
    for (let k = 0; k < n; k++) {
      // a hand never stacks perfectly
      add(parent, tokenGeo, [tokenFaces[i], tokenEdge], [x + Math.sin(k * 7.3 + i) * 0.035, k * TOKEN.t, z + Math.cos(k * 5.1 + i) * 0.035], [FLAT, Math.sin(k * 3.7 + i * 2) * 0.5, 0])
    }
  }
  function fullSet(x: number) {
    const set = new THREE.Group()
    set.position.x = x
    add(set, boxGeo, boxSkin, [0, 0.475, -0.9], [0, -0.1, 0])
    COUNTS.forEach((n, i) => {
      const deck = new THREE.InstancedMesh(cardGeo, [backs[i], paper], n)
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
      for (let k = 0; k < n; k++) {
        q.setFromEuler(e.set(FLAT, 0, Math.sin(k * 9.1 + i) * 0.012))
        m.compose(new THREE.Vector3(Math.sin(k * 4.3) * 0.012, k * CARD.t, Math.cos(k * 6.1) * 0.012), q, new THREE.Vector3(1, 1, 1))
        deck.setMatrixAt(k, m)
      }
      deck.castShadow = deck.receiveShadow = true
      const at: [number, number, number][] = [[-4.75, 0, -2.6], [-4.95, 0, 0.35], [4.85, 0, -2.4]]
      deck.position.set(...at[i]); deck.rotation.y = [0.22, 0.08, -0.2][i]
      set.add(deck)
    })
    add(set, nobleGeo, [nobleFaces[0], paper], [4.3, 0, 0.85], [FLAT, -0.16, 0])
    add(set, nobleGeo, [nobleFaces[1], paper], [2.55, 0.02, 2.25], [FLAT, 0.24, 0]).position.y = 0.075
    pile(set, 0, -2.75, 1.75, 5); pile(set, 1, -1.5, 2.35, 4); pile(set, 2, -3.55, 2.75, 3)
    pile(set, 3, -0.2, 1.7, 5); pile(set, 4, -2.35, 3.05, 2); pile(set, 5, 0.85, 2.75, 5)
    scene.add(set)
  }
  fullSet(PLACE.hero)
  fullSet(PLACE.final)

  // ---- 90 cards
  const deckZ = 1.95
  mat(PLACE.deck, deckZ - 0.5, 10.6, 4.6, 0x4c0c1a)
  const decks = COUNTS.map((n, i) => {
    const mesh = new THREE.InstancedMesh(cardGeo, [backs[i], paper], n)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  })
  const tmp = { m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(), one: new THREE.Vector3(1, 1, 1) }
  const spread = portrait ? 2.12 : 3.1

  function layDeck() {
    // slow for the first cards, quick through the middle, slow for the last
    const t = clamp(S.deck)
    const eased = mix(t, smooth(t), 0.75) * (DECK_SIZE - 1 + FLIGHT)
    let i = 0
    for (let level = 0; level < 3; level++) {
      const mesh = decks[level]
      const below = level === 0 ? 0 : COUNTS.slice(0, level).reduce((a, b) => a + b)
      const base = 0.06 + below * CARD.t
      // after the build the three levels part company
      let dx = 0, dy = 0
      if (level === 0) dx = -spread * S.gyan
      if (level === 1) dy = S.lift * 1.5 - S.lower * (1.5 + COUNTS[0] * CARD.t)
      if (level === 2) {
        dy = S.lift * 1.5 - S.lower * (1.5 + COUNTS[0] * CARD.t) + Math.sin(S.charitra * Math.PI) * 1.1 - S.charitra * COUNTS[1] * CARD.t
        dx = spread * smooth(S.charitra)
      }
      for (let k = 0; k < COUNTS[level]; k++, i++) {
        const u = clamp((eased - i) / FLIGHT)
        const rise = clamp(u / 0.62), lay = clamp((u - 0.62) / 0.38)
        const y = base + k * CARD.t
        const jitter = Math.sin(i * 12.9) * 0.012
        if (u <= 0) tmp.p.set(PLACE.deck, -20, 0)
        else {
          const top = y + 1.95, front = TABLE_FRONT + 0.5
          const fold = smooth(lay)
          // the card overshoots by a hair, then the stack takes its weight
          const settle = lay > 0.8 ? Math.sin((lay - 0.8) * 5 * Math.PI) * 0.03 : 0
          tmp.p.set(
            PLACE.deck + dx + jitter,
            mix(mix(-4.6, top, 1 - (1 - rise) ** 1.7), y, fold ** 1.5) + settle + dy,
            mix(front, deckZ + Math.cos(i * 7.7) * 0.012, 1 - (1 - lay) ** 2),
          )
          tmp.e.set(mix(-0.06, FLAT, fold), 0, Math.sin(i * 5.3) * 0.012 * fold)
        }
        tmp.q.setFromEuler(tmp.e)
        mesh.setMatrixAt(k, tmp.m.compose(tmp.p, tmp.q, tmp.one))
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  /** How many cards have landed, for the counter. */
  const landed = () => {
    const t = clamp(S.deck)
    return Math.min(DECK_SIZE, Math.max(0, Math.floor(mix(t, smooth(t), 0.75) * (DECK_SIZE - 1 + FLIGHT) - FLIGHT + 1.02)))
  }

  // ---- five principles on a brass rail
  const slate = new THREE.MeshPhysicalMaterial({ color: 0x17110f, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 })
  const BIG = 1.45
  const seats: [number, number, number][] = portrait
    ? [[-1.55, 0, 1.6], [0, 0, 1.6], [1.55, 0, 1.6], [-0.85, 1.55, 0.2], [0.85, 1.55, 0.2]]
    : [-3.5, -1.75, 0, 1.75, 3.5].map((x) => [x, 0, 1])
  const rail = (w: number, y: number, z: number) => {
    add(scene, new RoundedBoxGeometry(w, 0.3, 0.62, 3, 0.05), brass, [PLACE.five, y + 0.23, z])
    add(scene, new THREE.BoxGeometry(w - 0.3, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0x0b0605, roughness: 1 }), [PLACE.five, y + 0.375, z]).castShadow = false
  }
  add(scene, new RoundedBoxGeometry(portrait ? 5.6 : 10.4, 0.1, portrait ? 4 : 3.4, 3, 0.04), slate, [PLACE.five, 0.05, 0.9])
  if (portrait) {
    rail(4.9, 0, 1.6); rail(3.6, 1.55, 0.2)
    add(scene, new RoundedBoxGeometry(4.2, 1.6, 1.2, 3, 0.05), slate, [PLACE.five, 0.85, 0.2])
  } else rail(9.2, 0, 1)
  const gems = seats.map(([x, y, z], i) => {
    const holder = new THREE.Group()
    holder.position.set(PLACE.five + x, y + 0.3, z)
    const m = add(holder, tokenGeo, [tokenFaces[i], tokenEdge], [0, TOKEN.r * BIG, -TOKEN.t * BIG * 0.5], [-0.1, 0, 0])
    m.scale.setScalar(BIG)
    scene.add(holder)
    return { holder, y: y + 0.3, lift: 0, turn: 0 }
  })
  pile(scene, 5, PLACE.five + (portrait ? 1.7 : 4.35), portrait ? 2.75 : 2.2, 3)
  scene.children.slice(-3).forEach((m) => { m.position.y += 0.1 })

  // ---- fifteen
  const plinth = portrait ? 2.75 : 0.5
  const velvet = leather(0x3a0914, 2, 1)
  add(scene, new RoundedBoxGeometry(portrait ? 4.4 : 5.2, plinth, 1.7, 3, 0.06), velvet, [PLACE.fifteen, plinth / 2, -0.7])
  add(scene, new THREE.BoxGeometry(portrait ? 4.42 : 5.22, 0.04, 1.72), gold, [PLACE.fifteen, plinth - 0.12, -0.7])
  const numeral = (() => {
    const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${FIFTEEN}"/></svg>`).paths.flatMap((p) => p.toShapes())
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 95, bevelThickness: 12, bevelSize: 8, bevelSegments: 4, curveSegments: 14 })
    g.computeBoundingBox()
    const b = g.boundingBox!, s = (portrait ? 3.0 : 3.5) / (b.max.y - b.min.y)
    g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -47)
    g.scale(s, s, s)
    return add(scene, g, gold, [PLACE.fifteen, plinth, -0.7])
  })()
  const winners = [-1, 1].map((dir) => {
    const x = PLACE.fifteen + dir * (portrait ? 1.17 : 3.35), z = portrait ? 1.7 : 1.1
    const foot = add(scene, new RoundedBoxGeometry(1.7, 0.16, 0.4, 3, 0.04), brass, [x, 0.08, z], [0, -dir * (portrait ? 0.08 : 0.3), 0])
    const m = add(scene, nobleGeo, [nobleFaces[dir < 0 ? 0 : 1], paper], [x, 0, z])
    return { m, foot, dir, x, z }
  })

  // ---- the offer: the box stands up, lid to the camera
  mat(PLACE.offer, 1, 9.5, 5, 0x121833)
  {
    const set = new THREE.Group()
    set.position.set(PLACE.offer, 0.06, 0.6)
    add(set, boxGeo, boxSkin, [0, 1.575, 0], [Math.PI / 2 - 0.05, 0, 0])
    pile(set, 3, -2.2, 1.35, 3); pile(set, 0, 2.35, 1.2, 4); pile(set, 5, 1.2, 1.7, 2)
    set.rotation.y = portrait ? -0.12 : -0.3
    scene.add(set)
  }

  // ---- frame loop
  let dirty = true
  let lastDeck = ''
  const aim = new THREE.Vector3()
  const watchers = new Set<() => void>()

  function apply() {
    const deckKey = `${S.deck}|${S.lift}|${S.gyan}|${S.lower}|${S.charitra}`
    if (deckKey !== lastDeck) { layDeck(); lastDeck = deckKey }

    gems.forEach((g) => {
      g.holder.position.y = g.y + g.lift * 0.42
      g.holder.rotation.y = g.turn
    })
    winners.forEach((w) => {
      const u = clamp(w.dir < 0 ? S.left : S.right)
      const rise = clamp(u / 0.6), set = clamp((u - 0.6) / 0.4)
      const over = 1 - (1 - rise) ** 2
      w.m.visible = u > 0
      w.m.position.set(
        mix(w.x - w.dir * (portrait ? 0 : 0.7), w.x, set),
        mix(mix(-5, 2.6, over), 1.52, smooth(set)) + (set > 0.75 ? Math.sin((set - 0.75) * 4 * Math.PI) * 0.045 : 0),
        mix(TABLE_FRONT + 0.7, w.z, smooth(set)),
      )
      w.m.rotation.set(-0.07 - Math.sin(set * Math.PI) * 0.12, -w.dir * mix(0.9, portrait ? 0.08 : 0.3, smooth(set)), 0, 'YXZ')
    })
    numeral.rotation.y = (1 - S.num) * -0.5

    background.setRGB(S.r, S.g, S.b).multiplyScalar(0.25 + 0.75 * intro.light)
    camera.position.set(S.px, S.py, S.pz)
    if (intro.push) camera.position.lerp(aim.set(S.tx, S.ty, S.tz), -intro.push)
    camera.lookAt(S.tx, S.ty, S.tz)
    fit()

    key.position.set(S.lx + S.kx, S.ky, S.lz + S.kz)
    key.target.position.set(S.lx, 0, S.lz)
    key.intensity = 215 * S.key * intro.light
    rim.position.set(S.lx + 5.5, 4.2, S.lz - 6.5)
    rim.target.position.set(S.lx, 0.6, S.lz)
    rim.intensity = 62 * S.rim * intro.light
    scene.environmentIntensity = 0.5 * S.env * intro.light
    const power = Math.max(S.beam, intro.beam)
    beam.visible = power > 0.001
    beam.position.set(S.lx, 5.5, S.lz)
    ;(beam.material as THREE.ShaderMaterial).uniforms.power.value = power * 0.3
  }

  let W = 1, H = 1
  /** Keep the composition's width when the window is narrower than it was framed for. */
  function fit() {
    const framed = portrait ? 0.5 : 1.6
    const half = Math.tan(THREE.MathUtils.degToRad(S.fov / 2))
    const aspect = W / H
    camera.aspect = aspect
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(aspect < framed ? (half * framed) / aspect : half))
    camera.setViewOffset(W, H, -S.ox * W, -S.oy * H, W, H)
  }

  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(W, H, false)
    dirty = true
  }

  function frame() {
    if (!dirty || document.hidden) return
    dirty = false
    apply()
    renderer.render(scene, camera)
    watchers.forEach((w) => w())
  }

  /** Where the five tokens are on screen, as fractions, so real buttons can sit on them. */
  function gemSpots() {
    return gems.map((g) => {
      const c = g.holder.position.clone(); c.y += TOKEN.r * BIG
      const edge = c.clone().add(new THREE.Vector3(TOKEN.r * BIG, 0, 0))
      c.project(camera); edge.project(camera)
      return { x: (c.x + 1) / 2, y: (1 - c.y) / 2, r: Math.abs(edge.x - c.x) / 2 }
    })
  }

  canvas.addEventListener('webglcontextrestored', () => { dirty = true })
  resize()
  return {
    S, intro, gems, landed, gemSpots, resize, frame, watchers, portrait,
    touch: () => { dirty = true },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        for (const x of ([] as THREE.Material[]).concat(m.material ?? [])) {
          for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose()
          x.dispose()
        }
      })
      scene.environment?.dispose()
      renderer.dispose()
    },
  }
}
export type World = ReturnType<typeof createWorld>

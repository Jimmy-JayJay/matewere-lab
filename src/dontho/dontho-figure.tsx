// Dontho, the water drop from Budget, as a pure function of time. Nimby's companion: the cloud and
// what falls from it.
//
// Like NimbyFigure, this draws one exact frame from a clock: no CSS animation, no timers, no state,
// no hooks. A live wrapper feeds it requestAnimationFrame time on the web; a video renderer feeds it
// frame / fps. The water inside the drop is `level` (0 empty, 1 full): in Budget it is what is left
// to spend this cycle, so the drop drains as the month goes and fills again on payday.
//
// Canonical copy: matewere-lab/src/dontho/. Apps carry copies of this file; change it here first.

export type DonthoMood =
  | 'idle' // wobbles like a water surface, blinks
  | 'drip' // a spend saved: squashes and lets one drop go, which splashes
  | 'joy' // money in: a hop, happy eyes, two sparkles
  | 'boing' // a tap: jelly wobble
  | 'worried' // spending faster than the daily amount: sways, sweats, worried mouth
  | 'proud' // a no-spend day: eyes smiling shut, a slow sway, a twinkle
  | 'low' // little left this cycle: slumped, eyes down, a frown, a sigh and now and then a tear

export type DonthoPalette = {
  empty: string // the drop above the water line
  water: string // the water inside
  face: string // eyes and mouth
  cheek: string
  drop: string // the drip, the splash and the sweat bead, drawn outside the body
  line?: string // outline, for drops that sit on a background of the same lightness
  shine?: string // the highlight streak on the upper left
}

// Four looks, the first drafts A to C plus a dark-mode cream.
export const DONTHO_PALETTES = {
  // A: cobalt body, cream face.
  cobalt: { empty: '#5A88AA', water: '#1D4E6E', face: '#FBF6F0', cheek: '#E8A27C', drop: '#1D4E6E', shine: '#FBF6F0' },
  // B: cream with an outline, like Nimby.
  cream: { empty: '#FBF6F0', water: '#A8CBE6', face: '#16181D', cheek: '#C9683B', drop: '#1D4E6E', line: '#16181D' },
  // C: sky blue, dark face; the most like water.
  sky: { empty: '#D3E4F1', water: '#79ACD4', face: '#16181D', cheek: '#C9683B', drop: '#5B8DB5', line: '#5B8DB5', shine: '#FFFFFF' },
  // B for dark backgrounds.
  night: { empty: '#1F2228', water: '#2F5F86', face: '#F0EEE9', cheek: '#E3A47A', drop: '#6FA8D6', line: '#F0EEE9' },
} satisfies Record<string, DonthoPalette>

export type DonthoPaletteName = keyof typeof DONTHO_PALETTES

// Reads the host app's tokens, falling back to the cream look, so it themes itself.
export const DONTHO_PALETTE_CSS: DonthoPalette = {
  empty: 'var(--dontho-empty, var(--card, #FBF6F0))',
  water: 'var(--dontho-water, #A8CBE6)',
  face: 'var(--dontho-face, var(--foreground, #16181D))',
  cheek: 'var(--dontho-cheek, var(--accent, #C9683B))',
  drop: 'var(--dontho-drop, var(--primary, #1D4E6E))',
  line: 'var(--dontho-line, var(--foreground, #16181D))',
}

// How long each one-shot mood plays before Dontho settles back to idle (seconds). 0 means it holds.
export const DONTHO_DURATION: Record<DonthoMood, number> = { idle: 0, drip: 1.4, joy: 1.6, boing: 0.9, worried: 0, proud: 0, low: 0 }

export type DonthoFigureProps = {
  t: number // seconds since start (any monotonic clock)
  mood?: DonthoMood
  moodStart?: number // t at which `mood` began
  level?: number // water inside, 0 to 1
  look?: { x: number; y: number } // where the eyes point, each -1 to 1
  hover?: boolean // pointer over Dontho: eyes widen
  tilt?: number // degrees the water surface leans, from the phone's tilt; 0 is level
  splash?: number // extra slosh, 0 to about 3, from how fast the tilt is changing
  still?: boolean // reduced motion: hold a calm pose, keep the mood's face
  size?: number // rendered width in px
  palette?: DonthoPalette
  id?: string // unique per figure on a page, for the water's clip path
  className?: string
}

const TAU = Math.PI * 2
// Rounded for attributes, so the server's and the browser's floating point agree on first paint.
const r3 = (v: number) => Math.round(v * 1000) / 1000
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(v))
const between = (u: number, a: number, b: number) => clamp((u - a) / (b - a))
const bump = (u: number, a: number, b: number) => (u > a && u < b ? Math.sin(Math.PI * between(u, a, b)) : 0)
// Damped spring from 1 to 0: the jelly after a landing.
const settle = (u: number, k = 3.6, w = 15) => (u < 0 ? 0 : Math.exp(-k * u) * Math.cos(w * u))

// The same blink schedule as Nimby, offset so the two never blink together.
function blinkAmount(t: number): number {
  const period = 4.7
  const n = Math.floor(t / period)
  const jitter = ((Math.sin(n * 78.233 + 1.7) * 43758.5453) % 1 + 1) % 1
  const at = n * period + 0.6 + jitter * 3
  const d = t - at
  const one = (x: number) => (x >= 0 && x < 0.14 ? Math.sin((x / 0.14) * Math.PI) : 0)
  return Math.max(one(d), jitter > 0.72 ? one(d - 0.24) : 0)
}

// The drop: a point at the top, a circle of radius 32 at the bottom (centre 50,72; base at y 104).
const BODY = 'M50 6 C44 20 18 46 18 72 A32 32 0 0 0 82 72 C82 46 56 20 50 6 Z'
const BASE_Y = 104

type Pose = {
  x: number
  y: number
  skew: number // degrees; the tip sways while the base stays put
  sx: number
  sy: number
  mouth: 'smile' | 'grin' | 'worried' | 'o' | 'sad'
  eyes: 'open' | 'happy' | 'low'
  eyeLift: number
  slosh: number // how much the water surface moves
  drip: { y: number; opacity: number } | null
  splash: number // 0..1 progress, -1 for none
  sparkle: number // 0..1 progress, -1 for none
  sweat: number // 0..1 progress, -1 for none
  twinkle: number // 0..1 progress, -1 for none
  tear: number // 0..1 progress, -1 for none
}

function pose(p: Required<Pick<DonthoFigureProps, 't' | 'mood' | 'moodStart' | 'hover' | 'still'>>): Pose {
  const { t, hover, still } = p
  const u = t - p.moodStart
  const mood = DONTHO_DURATION[p.mood] > 0 && u > DONTHO_DURATION[p.mood] ? 'idle' : p.mood

  // Idle: a 3 s breath, and the tip sways on a different 2.6 s beat, so it never looks looped.
  const breath = still ? 0 : Math.sin((TAU * t) / 3)
  const base: Pose = {
    x: 0,
    y: -1.2 * breath,
    skew: still ? 0 : 2.2 * Math.sin((TAU * t) / 2.6),
    sx: 1 - 0.015 * breath,
    sy: 1 + 0.022 * breath,
    mouth: 'smile',
    eyes: 'open',
    eyeLift: hover ? 0.8 : 0,
    slosh: 1,
    drip: null,
    splash: -1,
    sparkle: -1,
    sweat: -1,
    twinkle: -1,
    tear: -1,
  }

  if (still) {
    if (mood === 'low') return { ...base, eyes: 'low', mouth: 'sad', sy: 0.95, sx: 1.03 }
    if (mood === 'worried') return { ...base, mouth: 'worried' }
    if (mood === 'proud') return { ...base, eyes: 'happy', mouth: 'grin' }
    if (mood === 'joy') return { ...base, eyes: 'happy', mouth: 'grin' }
    return base
  }

  switch (mood) {
    case 'drip': {
      // Squash at the base, let one drop go, spring back; the drop falls and splashes.
      const squash = bump(u, 0, 0.24)
      const spring = settle((u - 0.24) * 1.3)
      const fall = between(u, 0.16, 0.56)
      return {
        ...base,
        sy: base.sy - 0.1 * squash + 0.06 * spring,
        sx: base.sx + 0.08 * squash - 0.045 * spring,
        mouth: u > 0.05 && u < 0.55 ? 'o' : 'smile',
        slosh: 1 + 3 * Math.exp(-3 * u),
        drip: u > 0.12 && u < 0.56 ? { y: BASE_Y + 1 + 12 * fall * fall, opacity: between(u, 0.12, 0.18) } : null,
        splash: u >= 0.56 && u < 1.15 ? between(u, 0.56, 1.15) : -1,
      }
    }
    case 'joy': {
      // Crouch, hop, land with a jiggle; sparkles while in the air.
      const crouch = bump(u, 0, 0.16)
      const air = bump(u, 0.14, 0.62)
      const land = settle((u - 0.62) * 1.5)
      return {
        ...base,
        y: base.y - 13 * air,
        sy: base.sy - 0.09 * crouch + 0.07 * air - 0.09 * land,
        sx: base.sx + 0.07 * crouch - 0.05 * air + 0.07 * land,
        skew: base.skew * (1 - air),
        eyes: u > 0.12 && u < 1.35 ? 'happy' : 'open',
        mouth: 'grin',
        slosh: 1 + 3.5 * bump(u, 0.1, 1.2),
        sparkle: u > 0.25 && u < 1.25 ? between(u, 0.25, 1.25) : -1,
      }
    }
    case 'boing': {
      const wob = Math.exp(-4.5 * u)
      return {
        ...base,
        skew: base.skew + 9 * wob * Math.sin(17 * u),
        sy: base.sy + 0.07 * wob * Math.cos(17 * u + 0.6),
        sx: base.sx - 0.05 * wob * Math.cos(17 * u + 0.6),
        eyes: u < 0.35 ? 'happy' : 'open',
        mouth: 'grin',
        slosh: 1 + 4 * wob,
      }
    }
    case 'worried': {
      // A slow, uneasy sway; a bead of sweat runs down every 2.4 s.
      return {
        ...base,
        x: 1.6 * Math.sin((TAU * t) / 3.4),
        skew: 3.2 * Math.sin((TAU * t) / 1.7),
        mouth: 'worried',
        slosh: 1.8,
        sweat: (((t - p.moodStart) / 2.4) % 1 + 1) % 1,
      }
    }
    case 'proud': {
      // Content: eyes smiling shut, a slower sway, a small star now and then.
      const k = (((t - p.moodStart) / 3.2) % 1 + 1) % 1
      return {
        ...base,
        skew: 3 * Math.sin((TAU * t) / 3.6),
        eyes: 'happy',
        mouth: 'grin',
        slosh: 0.6,
        twinkle: k < 0.35 ? k / 0.35 : -1,
      }
    }
    case 'low': {
      // Gloomy: slumped lower and wider, barely swaying; every 5.5 s a slow sigh (a lift, then a deeper
      // sag), and every 9 s a tear runs down from the left eye.
      const k = ((u / 5.5) % 1 + 1) % 1
      const sigh = 0.03 * bump(k, 0, 0.3) - 0.035 * bump(k, 0.3, 0.75)
      const tk = ((u / 9) % 1 + 1) % 1
      const breath = Math.sin((TAU * t) / 4.4)
      return {
        ...base,
        y: -0.5 * breath,
        skew: 1.2 * Math.sin((TAU * t) / 5.2),
        sy: 0.95 + 0.012 * breath + sigh,
        sx: 1.03 - 0.008 * breath - 0.6 * sigh,
        eyes: 'low',
        mouth: 'sad',
        slosh: 0.35,
        tear: tk > 0.3 && tk < 0.75 ? between(tk, 0.3, 0.75) : -1,
      }
    }
    default:
      return base
  }
}

// The water line for a level, by area rather than height: the tip holds little, so a line set by
// height would make 70% look nearly full. Worked out once from the drop's shape: the bottom is a
// circle (centre 50,72, radius 32), the top two mirrored curves from the tip to (18,72).
const SURFACE: number[] = (() => {
  const half = new Map<number, number>()
  for (let s = 0; s <= 1; s += 0.0005) {
    const m = 1 - s // cubic from (50,6) via (44,20), (18,46) to (18,72)
    const x = m ** 3 * 50 + 3 * m * m * s * 44 + 3 * m * s * s * 18 + s ** 3 * 18
    const y = Math.round(m ** 3 * 6 + 3 * m * m * s * 20 + 3 * m * s * s * 46 + s ** 3 * 72)
    half.set(y, Math.max(half.get(y) ?? 0, 50 - x))
  }
  for (let y = 72; y <= BASE_Y; y++) half.set(y, Math.sqrt(Math.max(0, 32 ** 2 - (y - 72) ** 2)))
  // Area below each whole y, from the base up.
  const below: { y: number; a: number }[] = []
  let a = 0
  for (let y = BASE_Y; y >= 6; y--) {
    a += 2 * (half.get(y) ?? 0)
    below.push({ y, a })
  }
  // For each percent, the first y whose area below reaches it.
  return Array.from({ length: 101 }, (_, i) => below.find((b) => b.a >= (a * i) / 100)?.y ?? 6)
})()

function surfaceAt(level: number) {
  if (level <= 0) return BASE_Y + 2
  if (level >= 1) return 2 // above the tip, so the surface never shows when full
  const i = Math.floor(level * 100)
  return SURFACE[i] + (SURFACE[Math.min(100, i + 1)] - SURFACE[i]) * (level * 100 - i)
}

// The water inside: a gently moving surface at the level, filled down past the base. `tilt` (degrees)
// turns the surface about the middle, so the water stays level with the ground when the phone tilts.
function waterPath(level: number, t: number, slosh: number, still: boolean, tilt: number) {
  if (level <= 0) return ''
  const surface = surfaceAt(clamp(level))
  const amp = still ? 0 : 1.1 * slosh
  const slope = Math.tan((clamp(tilt, -35, 35) * Math.PI) / 180)
  const pts: string[] = []
  for (let x = 12; x <= 88; x += 4) {
    const y = surface + (x - 50) * slope + amp * Math.sin(x / 8 + t * 2.4) + 0.4 * amp * Math.sin(x / 3.5 - t * 3.1)
    pts.push(`${x} ${Math.min(111, y).toFixed(2)}`)
  }
  return `M${pts.join(' L')} L88 112 L12 112 Z`
}

// A four-point star centred on (x, y), for sparkles and the twinkle.
function Star({ x, y, r: size, color, opacity, spin }: { x: number; y: number; r: number; color: string; opacity: number; spin: number }) {
  const r = r3(size)
  const w = r3(r * 0.28)
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${r3(spin)})`}
      d={`M0 ${-r} Q${w} ${-w} ${r} 0 Q${w} ${w} 0 ${r} Q${-w} ${w} ${-r} 0 Q${-w} ${-w} 0 ${-r} Z`}
      fill={color}
      opacity={opacity}
    />
  )
}

// A small teardrop with its point up, for the drip and the sweat bead.
function Bead({ x: bx, y: by, r, color, opacity }: { x: number; y: number; r: number; color: string; opacity: number }) {
  const x = r3(bx)
  const y = r3(by)
  return (
    <path
      d={`M${x} ${y - r * 2.1} C${x - r * 0.4} ${y - r * 1.2} ${x - r} ${y - r * 0.6} ${x - r} ${y} A${r} ${r} 0 0 0 ${x + r} ${y} C${x + r} ${y - r * 0.6} ${x + r * 0.4} ${y - r * 1.2} ${x} ${y - r * 2.1} Z`}
      fill={color}
      opacity={opacity}
    />
  )
}

export function DonthoFigure({
  t,
  mood = 'idle',
  moodStart = 0,
  level = 1,
  look = { x: 0, y: 0 },
  hover = false,
  tilt = 0,
  splash = 0,
  still = false,
  size = 96,
  palette = DONTHO_PALETTE_CSS,
  id = 'dontho',
  className,
}: DonthoFigureProps) {
  const p = pose({ t, mood, moodStart, hover, still })
  const worried = mood === 'worried' && !still
  // Low looks down at the floor, whatever the pointer does.
  const low = p.eyes === 'low'
  const lookX = worried ? 1.8 * Math.sin((TAU * t) / 4.2) : low ? 0.5 * clamp(look.x, -1, 1) : 2 * clamp(look.x, -1, 1)
  const lookY = worried ? 0.8 * Math.sin((TAU * t) / 2.9) : low ? 2 : 1.5 * clamp(look.y, -1, 1)
  const blink = still || p.eyes === 'happy' ? 0 : blinkAmount(t)
  // Low eyes are heavy, half shut.
  const eyeRy = r3((low ? 3 : 4.8 + p.eyeLift) * (1 - 0.9 * blink))
  const clip = `${id}-body`

  // Squash, stretch and sway pivot on the base, so the drop reads as sitting on something.
  const body = `translate(${r3(p.x)} ${r3(p.y)}) translate(50 ${BASE_Y}) skewX(${r3(p.skew)}) scale(${r3(p.sx)} ${r3(p.sy)}) translate(-50 ${-BASE_Y})`

  return (
    <svg aria-hidden viewBox="0 0 100 120" width={size} height={size * 1.2} overflow="visible" className={className}>
      <defs>
        <clipPath id={clip}>
          <path d={BODY} />
        </clipPath>
      </defs>

      {p.sparkle >= 0 && (
        <g>
          <Star x={16} y={34} r={7 * bump(p.sparkle, 0, 1)} spin={90 * p.sparkle} color={palette.cheek} opacity={1} />
          <Star x={86} y={24} r={5 * bump(p.sparkle, 0.15, 1)} spin={-90 * p.sparkle} color={palette.drop} opacity={1} />
        </g>
      )}
      {p.twinkle >= 0 && <Star x={82} y={26} r={5 * bump(p.twinkle, 0, 1)} spin={45 * p.twinkle} color={palette.cheek} opacity={0.9} />}

      {p.drip && <Bead x={50} y={p.drip.y} r={3} color={palette.drop} opacity={r3(p.drip.opacity)} />}
      {p.splash >= 0 && (
        <g opacity={r3(1 - p.splash)}>
          <ellipse cx={50} cy={116} rx={r3(3 + 11 * p.splash)} ry={r3(1 + 2.6 * p.splash)} fill="none" stroke={palette.drop} strokeWidth={1.8} />
          {[-1, 1].map((side) => (
            <circle key={side} cx={r3(50 + side * (4 + 10 * p.splash))} cy={r3(116 - 9 * Math.sin(Math.PI * p.splash))} r={1.6} fill={palette.drop} />
          ))}
        </g>
      )}

      <g transform={body}>
        <path d={BODY} fill={palette.empty} />
        <g clipPath={`url(#${clip})`}>
          <path d={waterPath(level, t, p.slosh + splash, still, tilt)} fill={palette.water} />
        </g>
        {palette.shine && <path d="M33 58 q2 -10 9 -18" fill="none" stroke={palette.shine} strokeWidth={3.5} strokeLinecap="round" opacity={0.5} />}
        {palette.line && <path d={BODY} fill="none" stroke={palette.line} strokeOpacity={0.8} strokeWidth={2.5} strokeLinejoin="round" />}

        {p.eyes === 'happy' ? (
          <g fill="none" stroke={palette.face} strokeWidth={2.6} strokeLinecap="round">
            <path d="M36.2 73.5 q3.8 -5.5 7.6 0" />
            <path d="M56.2 73.5 q3.8 -5.5 7.6 0" />
          </g>
        ) : (
          <g transform={`translate(${r3(lookX)} ${r3(lookY)})`} fill={palette.face}>
            <ellipse cx="40" cy="72" rx="3.6" ry={eyeRy} />
            <ellipse cx="60" cy="72" rx="3.6" ry={eyeRy} />
          </g>
        )}
        {worried && <path d="M35 64 l8 -2.5 M65 64 l-8 -2.5" stroke={palette.face} strokeWidth={2} strokeLinecap="round" opacity={0.7} />}
        {/* Low: brows sloping down and out, the sad way. */}
        {low && <path d="M33.5 66.5 l9 -4 M66.5 66.5 l-9 -4" stroke={palette.face} strokeWidth={2.2} strokeLinecap="round" opacity={0.8} />}
        {/* No rosy cheeks when low: the colour drains. */}
        <circle cx="33" cy="82" r="3.6" fill={palette.cheek} opacity={p.eyes === 'happy' ? 0.7 : low ? 0.15 : 0.5} />
        <circle cx="67" cy="82" r="3.6" fill={palette.cheek} opacity={p.eyes === 'happy' ? 0.7 : low ? 0.15 : 0.5} />
        <Mouth kind={p.mouth} color={palette.face} />
        {p.tear >= 0 && <Bead x={38} y={80 + 13 * ease(p.tear)} r={1.9} color={palette.drop} opacity={r3(bump(p.tear, 0, 1) * 0.85)} />}
      </g>

      {p.sweat >= 0 && (
        <Bead x={86 + p.x} y={50 + 16 * ease(p.sweat)} r={2.4} color={palette.drop} opacity={r3(bump(p.sweat, 0, 1) * 0.9)} />
      )}
    </svg>
  )
}

function Mouth({ kind, color }: { kind: Pose['mouth']; color: string }) {
  const stroke = { fill: 'none', stroke: color, strokeWidth: 2.6, strokeLinecap: 'round' as const }
  switch (kind) {
    case 'grin':
      return <path d="M43.5 81.5 q6.5 8 13 0 z" fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    case 'worried':
      return <path d="M45 86 q5 -4 10 0" {...stroke} />
    case 'sad':
      return <path d="M43 89 q7 -6.5 14 0" {...stroke} />
    case 'o':
      return <ellipse cx="50" cy="84" rx="2.6" ry="3.1" {...stroke} strokeWidth={2.2} />
    default:
      return <path d="M44 82 q6 6 12 0" {...stroke} />
  }
}

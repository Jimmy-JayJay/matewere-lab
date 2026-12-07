'use client'

// Live Dontho for apps and websites: feeds DonthoFigure the clock with requestAnimationFrame, only
// while it is on screen, and holds still under prefers-reduced-motion. Eyes follow the pointer; a tap
// wobbles it. Changing `mood` or `moodKey` restarts that mood from its first frame. A change of
// `level` drains or fills the water smoothly over about a second instead of jumping.
//
// With `tilt`, the water follows the phone: its surface stays level with the ground as the phone turns,
// lagging on a spring so it sloshes, and a shake wobbles Dontho. Android gives the motion readings
// freely; an iPhone asks first (askMotion, from a tap).

import { useEffect, useId, useRef, useState } from 'react'
import { DonthoFigure, type DonthoMood, type DonthoPalette } from './dontho-figure'

type Props = {
  mood?: DonthoMood
  // Bump to replay the same mood (a second spend saved).
  moodKey?: number
  level?: number
  size?: number
  palette?: DonthoPalette
  followPointer?: boolean
  tapToWobble?: boolean
  // The water follows the phone's tilt, and a shake wobbles it.
  tilt?: boolean
  className?: string
}

type Target = { mood: DonthoMood; key: string }

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Asks for the motion readings where the browser wants a tap first (iPhone). False only when asked and
 * refused; a browser with no motion readings at all is not refused, it simply never sends any. */
export async function askMotion(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return true
  const ask = (DeviceMotionEvent as unknown as MotionPermission).requestPermission
  if (typeof ask !== 'function') return true
  try {
    return (await ask()) === 'granted'
  } catch {
    return false
  }
}

// The phone's roll in the screen's own plane, in degrees (clockwise positive), from where gravity
// points. Null when the phone lies nearly flat and the reading means little.
function roll(e: DeviceMotionEvent): number | null {
  const g = e.accelerationIncludingGravity
  if (!g || g.x == null || g.y == null) return null
  if (Math.hypot(g.x, g.y) < 2.5) return null
  const turned = window.screen.orientation?.angle ?? 0
  const a = (Math.atan2(-g.x, g.y) * 180) / Math.PI - turned
  return ((a + 540) % 360) - 180
}

export function DonthoLive({ mood = 'idle', moodKey = 0, level = 1, size = 96, palette, followPointer = true, tapToWobble = true, tilt = false, className }: Props) {
  const id = useId().replace(/:/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const target = useRef<Target>({ mood, key: `${mood}:${moodKey}` })
  // The mood the props ask for, to go back to after a wobble.
  const asked = useRef<Target>({ mood, key: `${mood}:${moodKey}` })
  const active = useRef<Target & { at: number }>({ mood, key: `${mood}:${moodKey}`, at: 0 })
  const levelTarget = useRef(level)
  const shown = useRef(level)
  // The water's lean: where gravity says it should be, and where the spring has it now.
  const lean = useRef({ target: 0, angle: 0, speed: 0 })
  const [frame, setFrame] = useState({ t: 0, mood, moodStart: 0, level, lean: 0, splash: 0 })
  const [visible, setVisible] = useState(false)
  const [still, setStill] = useState(false)
  const [hover, setHover] = useState(false)
  const [look, setLook] = useState({ x: 0, y: 0 })

  useEffect(() => {
    target.current = { mood, key: `${mood}:${moodKey}` }
    asked.current = target.current
  }, [mood, moodKey])

  useEffect(() => {
    levelTarget.current = level
  }, [level])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(mq.matches)
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)))
    if (ref.current) io.observe(ref.current)
    mq.addEventListener('change', update)
    queueMicrotask(update)
    return () => {
      io.disconnect()
      mq.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (!visible || still) return
    const origin = performance.now() - frame.t * 1000 // resume where it left off
    let last = frame.t
    let raf = 0
    const tick = () => {
      const t = (performance.now() - origin) / 1000
      if (active.current.key !== target.current.key) active.current = { ...target.current, at: t }
      // Ease the water toward its target: most of the way in about a second.
      const dt = Math.min(0.05, t - last)
      shown.current += (levelTarget.current - shown.current) * (1 - Math.exp(-3 * dt))
      // An under-damped spring: the water overshoots a little and settles, as water does.
      const l = lean.current
      l.speed += (70 * (l.target - l.angle) - 7 * l.speed) * dt
      l.angle += l.speed * dt
      last = t
      setFrame({ t, mood: active.current.mood, moodStart: active.current.at, level: shown.current, lean: l.angle, splash: Math.min(3, Math.abs(l.speed) / 40) })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // frame.t is read once to resume; re-running on every frame would restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, still])

  useEffect(() => {
    if (!followPointer || still) return
    const onMove = (e: PointerEvent) => {
      const r = ref.current?.getBoundingClientRect()
      if (!r) return
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      const d = Math.hypot(dx, dy) || 1
      const reach = Math.min(1, d / 200)
      setLook({ x: (dx / d) * reach, y: (dy / d) * reach })
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [followPointer, still])

  // Never cut a drip or a hop short; a held mood (worried, low, proud) resumes after the wobble.
  const boing = () => {
    const playing = active.current.mood
    if (playing === 'drip' || playing === 'joy') return
    target.current = { mood: 'boing', key: `tap:${performance.now()}` }
    setTimeout(() => {
      if (target.current.mood === 'boing') target.current = { ...asked.current, key: `${asked.current.key}:after` }
    }, 900)
  }

  useEffect(() => {
    if (!tilt || still) {
      lean.current.target = 0
      return
    }
    let lastShake = 0
    const onMotion = (e: DeviceMotionEvent) => {
      const r = roll(e)
      // The surface keeps level with the ground, so on screen it leans against the phone's roll.
      if (r !== null) lean.current.target = Math.max(-35, Math.min(35, r))
      const a = e.acceleration
      const jolt = a && a.x != null && a.y != null && a.z != null ? Math.hypot(a.x, a.y, a.z) : 0
      if (jolt > 15 && performance.now() - lastShake > 1200) {
        lastShake = performance.now()
        boing()
      }
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [tilt, still])

  const wobble = () => {
    if (tapToWobble) boing()
  }

  return (
    <div
      ref={ref}
      aria-hidden
      className={className}
      style={{ width: size, height: size * 1.2, touchAction: 'manipulation' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onClick={wobble}
    >
      <DonthoFigure
        t={frame.t}
        mood={still ? mood : frame.mood}
        moodStart={frame.moodStart}
        level={still ? level : frame.level}
        look={look}
        hover={hover}
        still={still}
        size={size}
        palette={palette}
        id={id}
        tilt={still ? 0 : -frame.lean}
        splash={still ? 0 : frame.splash}
      />
    </div>
  )
}

'use client'

// Live Dontho for apps and websites: feeds DonthoFigure the clock with requestAnimationFrame, only
// while it is on screen, and holds still under prefers-reduced-motion. Eyes follow the pointer; a tap
// wobbles it. Changing `mood` or `moodKey` restarts that mood from its first frame. A change of
// `level` drains or fills the water smoothly over about a second instead of jumping.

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
  className?: string
}

type Target = { mood: DonthoMood; key: string }

export function DonthoLive({ mood = 'idle', moodKey = 0, level = 1, size = 96, palette, followPointer = true, tapToWobble = true, className }: Props) {
  const id = useId().replace(/:/g, '')
  const ref = useRef<HTMLDivElement>(null)
  const target = useRef<Target>({ mood, key: `${mood}:${moodKey}` })
  const active = useRef<Target & { at: number }>({ mood, key: `${mood}:${moodKey}`, at: 0 })
  const levelTarget = useRef(level)
  const shown = useRef(level)
  const [frame, setFrame] = useState({ t: 0, mood, moodStart: 0, level })
  const [visible, setVisible] = useState(false)
  const [still, setStill] = useState(false)
  const [hover, setHover] = useState(false)
  const [look, setLook] = useState({ x: 0, y: 0 })

  useEffect(() => {
    target.current = { mood, key: `${mood}:${moodKey}` }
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
      shown.current += (levelTarget.current - shown.current) * (1 - Math.exp(-3 * (t - last)))
      last = t
      setFrame({ t, mood: active.current.mood, moodStart: active.current.at, level: shown.current })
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

  const wobble = () => {
    // Never cut a drip or a hop short; the held moods (worried, proud) resume after the wobble.
    const playing = active.current.mood
    if (!tapToWobble || playing === 'drip' || playing === 'joy') return
    target.current = { mood: 'boing', key: `tap:${performance.now()}` }
    setTimeout(() => {
      if (target.current.mood === 'boing') target.current = { mood, key: `${mood}:${moodKey}:after` }
    }, 900)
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
      />
    </div>
  )
}

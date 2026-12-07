'use client'

import { useState } from 'react'
import { DonthoFigure, DONTHO_DURATION, DONTHO_PALETTES, type DonthoMood, type DonthoPaletteName } from '@/dontho/dontho-figure'
import { askMotion, DonthoLive } from '@/dontho/dontho-live'

const MOODS: { mood: DonthoMood; label: string; note: string }[] = [
  { mood: 'idle', label: 'Idle', note: 'Wobbles like water, blinks, watches the pointer.' },
  { mood: 'drip', label: 'Drip', note: 'A spend saved: squashes, lets one drop go, splash.' },
  { mood: 'joy', label: 'Joy', note: 'Money in: a hop with happy eyes and two sparkles.' },
  { mood: 'boing', label: 'Boing', note: 'A tap or click: a jelly wobble.' },
  { mood: 'worried', label: 'Worried', note: 'Spending faster than the daily amount: sways and sweats.' },
  { mood: 'proud', label: 'Proud', note: 'A no-spend day: eyes smiling shut, a slow sway, a twinkle.' },
  { mood: 'low', label: 'Low', note: 'Little left this cycle: slumped, eyes down, a frown, a sigh, a tear.' },
]

const LOOKS: { name: DonthoPaletteName; label: string; bg: string; ink: string }[] = [
  { name: 'cobalt', label: 'A · Cobalt', bg: '#FBF6F0', ink: '#16181D' },
  { name: 'cream', label: 'B · Cream', bg: '#FBF6F0', ink: '#16181D' },
  { name: 'sky', label: 'C · Sky', bg: '#FBF6F0', ink: '#16181D' },
  { name: 'night', label: 'B · Dark mode', bg: '#16181D', ink: '#F0EEE9' },
]

const button =
  'rounded-md border px-3 py-1.5 font-mono text-sm transition-transform hover:-translate-y-0.5 aria-pressed:border-primary aria-pressed:text-primary'
const label = 'font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase'

export function Playground() {
  const [mood, setMood] = useState<DonthoMood>('idle')
  const [key, setKey] = useState(0)
  const [level, setLevel] = useState(0.7)
  const [look, setLook] = useState<DonthoPaletteName>('cream')
  const [size, setSize] = useState(140)
  const [scrub, setScrub] = useState(0.4)
  const [scrubMood, setScrubMood] = useState<DonthoMood>('drip')
  const [tilt, setTilt] = useState(true)
  const [lean, setLean] = useState(0)

  const play = (m: DonthoMood) => {
    setMood(m)
    setKey((k) => k + 1)
  }
  // What Budget would do: a spend drips and lowers the water, income hops and fills it.
  const spend = () => {
    setLevel((l) => Math.max(0, +(l - 0.12).toFixed(2)))
    play('drip')
  }
  const income = () => {
    setLevel((l) => Math.min(1, +(l + 0.35).toFixed(2)))
    play('joy')
  }
  const theme = LOOKS.find((l) => l.name === look)!

  return (
    <div className="space-y-12">
      <section className="grid gap-8 md:grid-cols-[1fr_16rem]">
        <div className="flex min-h-80 items-center justify-center rounded-lg border" style={{ background: theme.bg }}>
          <DonthoLive mood={mood} moodKey={key} level={level} size={size} palette={DONTHO_PALETTES[look]} tilt={tilt} />
        </div>
        <div className="space-y-6">
          <div>
            <h2 className={label}>Try it as Budget would</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={spend}>
                Spend
              </button>
              <button type="button" className={button} onClick={income}>
                Income
              </button>
            </div>
          </div>
          <div>
            <h2 className={label}>Mood</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button key={m.mood} type="button" className={button} aria-pressed={mood === m.mood} onClick={() => play(m.mood)}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{MOODS.find((m) => m.mood === mood)?.note}</p>
          </div>
          <label className="block">
            <span className={label}>Left to spend {Math.round(level * 100)}%</span>
            <input type="range" min={0} max={1} step={0.01} value={level} onChange={(e) => setLevel(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
          </label>
          <div>
            <h2 className={label}>Look</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {LOOKS.map((l) => (
                <button key={l.name} type="button" className={button} aria-pressed={look === l.name} onClick={() => setLook(l.name)}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className={label}>Size {size}px</span>
            <input type="range" min={32} max={220} value={size} onChange={(e) => setSize(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
          </label>
          <div>
            <h2 className={label}>On a phone</h2>
            <button
              type="button"
              className={`${button} mt-3`}
              aria-pressed={tilt}
              onClick={async () => setTilt(!tilt && (await askMotion()))}
            >
              Water follows the tilt
            </button>
            <p className="mt-3 text-sm text-muted-foreground">Turn the phone and the water stays level; shake it for a wobble.</p>
          </div>
          <p className="text-sm text-muted-foreground">Click Dontho to wobble it. With reduced motion on, it holds still and keeps the mood&apos;s face.</p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Looks and sizes</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The three first drafts and a dark-mode cream, at 40 px (a header mark), 56 px (beside a figure) and 96 px.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {LOOKS.map((l) => (
            <div key={l.name} className="rounded-lg border p-5" style={{ background: l.bg }}>
              <p className="font-mono text-xs" style={{ color: l.ink, opacity: 0.6 }}>
                {l.label}
              </p>
              <div className="mt-3 flex items-end justify-around">
                {[40, 56, 96].map((s) => (
                  <DonthoLive key={s} mood={mood} moodKey={key} level={level} size={s} palette={DONTHO_PALETTES[l.name]} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Frame by frame</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Like Nimby, Dontho is a pure function of time, so any moment can be drawn exactly, for video too.
        </p>
        <div className="mt-4 grid gap-6 rounded-lg border bg-card p-6 md:grid-cols-[1fr_16rem]">
          <div className="flex items-center justify-center">
            <DonthoFigure t={scrub} mood={scrubMood} moodStart={0} level={level} size={140} palette={DONTHO_PALETTES[look]} id="scrub" tilt={lean} />
          </div>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {MOODS.filter((m) => DONTHO_DURATION[m.mood] > 0).map((m) => (
                <button key={m.mood} type="button" className={button} aria-pressed={scrubMood === m.mood} onClick={() => setScrubMood(m.mood)}>
                  {m.label}
                </button>
              ))}
            </div>
            <label className="block">
              <span className={label}>t = {scrub.toFixed(2)} s</span>
              <input
                type="range"
                min={0}
                max={DONTHO_DURATION[scrubMood] + 0.3}
                step={1 / 30}
                value={scrub}
                onChange={(e) => setScrub(Number(e.target.value))}
                className="mt-2 w-full accent-[var(--primary)]"
              />
            </label>
            <label className="block">
              <span className={label}>Tilt {lean}°</span>
              <input type="range" min={-35} max={35} value={lean} onChange={(e) => setLean(Number(e.target.value))} className="mt-2 w-full accent-[var(--primary)]" />
            </label>
          </div>
        </div>
      </section>
    </div>
  )
}

import type { Metadata } from 'next'
import { Playground } from './playground'

const description = 'Budget’s water-drop mascot, drawn in code: it drains as you spend and fills on payday.'

export const metadata: Metadata = {
  title: 'Dontho',
  description,
  alternates: { canonical: '/dontho' },
  openGraph: { type: 'website', url: '/dontho', title: 'Dontho | matewere.dev lab', description },
}

export default function DonthoPage() {
  return (
    <article>
      <header className="max-w-2xl">
        <p className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">Experiment · sketch</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Dontho</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          A drop of water, and Nimby&apos;s companion: the cloud and what falls from it. The water inside is what is left
          to spend, so Dontho drains through the month and fills again on payday. One SVG component draws any moment
          from a clock, the same way Nimby does.
        </p>
      </header>
      <div className="mt-12">
        <Playground />
      </div>
    </article>
  )
}

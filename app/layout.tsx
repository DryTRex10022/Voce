import type { Metadata } from 'next'
import './typography.css'
import './globals.css'
import './study.css'
import './foundation.css'
import './repertoire.css'
import './diction.css'
import './opera.css'
import './character.css'
import './vocal.css'
import './career.css'
import './academy.css'
import './yearbook.css'
import './quality.css'
import './tenebris.css'
import './studio-theme.css'
import './controls.css'
import './surfaces.css'
import './sidebar.css'
import './piece-detail.css'
import './piece-workspace.css'
import './piece-workspace-text.css'
import './piece-workspace-score.css'
import './piece-workspace-notes.css'
import './piece-workspace-media.css'
import './tenebris-edition.css'
import './tenebris-glass.css'
import './atelier.css'
import './nocturne.css'

export const metadata: Metadata = {
  title: 'VOCE · Personal Artist Studio',
  description:
    'My private digital workspace for classical singing, repertoire, diction, opera, dramaturgy, directing, conducting, education, and career development.',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

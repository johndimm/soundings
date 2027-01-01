import type { Metadata } from 'next'
import French from '../French'
import ChooseFrench from './ChooseFrench'

export const metadata: Metadata = {
  title: 'Soundings : aide',
  description: 'Promenez-vous dans un siècle de musique. Choisissez un style et laissez jouer.',
}

/** An address to send to French speakers. */
export default function FrenchGuidePage() {
  return <><ChooseFrench /><French /></>
}

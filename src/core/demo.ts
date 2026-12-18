import { getLang } from '../i18n'
import { SONGS, songChart } from './songs'
import type { Chart } from './types'

/** The song loaded on first visit: Ode to Joy, from the built-in list. */
export function demoChart(): Chart {
  return songChart(SONGS[0], getLang())
}

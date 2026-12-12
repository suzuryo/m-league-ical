import { M_LEAGUE_CONFIG } from './config'
import { generateICalendar } from './generators/ical-generator'
import { generateTournamentICalendar } from './generators/tournament-ical-generator'
import { parseExtraData } from './parsers/tournament-extra-parser'
import { MLeagueScraper } from './scrapers/m-league-scraper'
import { MTournamentScraper } from './scrapers/m-tournament-scraper'
import { saveToFile } from './utils/file-utils'
import { mergeMatches } from './utils/tournament-merger'

async function fetchMLeague(): Promise<void> {
  console.log('=== M-League ===')
  console.log(`Fetching the ${M_LEAGUE_CONFIG.periods[0].year} season...\n`)

  const scraper = new MLeagueScraper()
  const schedules = await scraper.fetchAll()

  if (schedules.length === 0) {
    console.log('No M-League schedule data found')
    return
  }

  console.log(`\nTotal: ${schedules.length} M-League matches found\n`)
  const ical = generateICalendar(schedules)
  await saveToFile('public/m-league-schedule.ics', ical)
  console.log('- public/m-league-schedule.ics generated')
}

async function fetchMTournament(): Promise<void> {
  console.log('\n=== M-Tournament ===')

  const scraper = new MTournamentScraper()
  const officialMatches = await scraper.fetch()
  const extraMatches = await parseExtraData('data/m-tournament-extra.yaml')
  const merged = mergeMatches(officialMatches, extraMatches)

  if (merged.length === 0) {
    console.log('No M-Tournament schedule data found')
    return
  }

  const extraCount = merged.length - officialMatches.length
  console.log(
    `\nTotal: ${merged.length} M-Tournament matches ` +
      `(official: ${officialMatches.length}, extra: ${extraCount})\n`,
  )

  const ical = generateTournamentICalendar(merged)
  await saveToFile('public/m-tournament-schedule.ics', ical)
  console.log('- public/m-tournament-schedule.ics generated')
}

async function main() {
  console.log('Starting schedule fetcher...\n')
  for (const fetchSchedule of [fetchMLeague, fetchMTournament]) {
    try {
      await fetchSchedule()
    } catch (error) {
      console.error('Error fetching schedule:', error)
      process.exitCode = 1
    }
  }
  if (!process.exitCode) {
    console.log('\nAll files generated successfully!')
  }
}

await main()

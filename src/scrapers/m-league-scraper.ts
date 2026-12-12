import { M_LEAGUE_CONFIG } from '../config'
import {
  parseLeagueGames,
  parseLeagueResponse,
} from '../parsers/m-league-json-parser'
import type { Schedule } from '../types/schedule'

export class MLeagueScraper {
  private async fetchPhase(phase: string) {
    const year = M_LEAGUE_CONFIG.periods[0].year
    const url = new URL(M_LEAGUE_CONFIG.gamesApiUrl)
    url.searchParams.set('year', String(year))
    url.searchParams.set('phase', phase)

    console.log(`Fetching schedule from: ${url}`)
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(
        `M-League schedule request failed with HTTP ${response.status}`,
      )
    }
    return parseLeagueResponse(await response.json(), year, phase)
  }

  async fetchAll(): Promise<Schedule[]> {
    const regular = await this.fetchPhase('regular')
    const otherPhases = [...new Set(regular.phases)].filter(
      (phase) => phase !== 'regular',
    )
    const postseason = await Promise.all(
      otherPhases.map((phase) => this.fetchPhase(phase)),
    )
    const games = [regular, ...postseason].flatMap((phase) => phase.games)
    return parseLeagueGames(games)
  }
}

import { M_LEAGUE_CONFIG } from '../config'
import type { Schedule } from '../types/schedule'
import { generateUid } from '../utils/calendar-utils'

const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: M_LEAGUE_CONFIG.calendar.timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const periodMonths = new Set(
  M_LEAGUE_CONFIG.periods.map(
    ({ year, month }) => `${year}-${String(month).padStart(2, '0')}`,
  ),
)

const displayOrder = new Map<string, number>(
  M_LEAGUE_CONFIG.teamDisplayOrder.map((team, index) => [team, index]),
)

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

export function parseLeagueResponse(
  data: unknown,
  year: number,
  phase: string,
): { phases: string[]; games: unknown[] } {
  if (
    !isRecord(data) ||
    !Array.isArray(data.seasons) ||
    !Array.isArray(data.games)
  ) {
    throw new Error('Invalid M-League schedule response')
  }
  if (data.stale !== false) {
    throw new Error('M-League schedule response is stale')
  }
  if (
    !isRecord(data.season) ||
    data.season.year !== year ||
    data.season.phase !== phase
  ) {
    throw new Error(
      `M-League response does not match the ${year} ${phase} phase`,
    )
  }

  const phases = data.seasons.map((season: unknown) => {
    if (
      !isRecord(season) ||
      typeof season.phase !== 'string' ||
      season.phase === ''
    ) {
      throw new Error('Invalid M-League phase in schedule response')
    }
    return season.phase
  })
  return { phases, games: data.games }
}

function parseGameDate(value: unknown): string {
  if (typeof value !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error('Invalid M-League game date')
  }
  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) {
    throw new Error('Invalid M-League game date')
  }
  return dateFormatter.format(timestamp)
}

function parseGameTeams(players: unknown): string[] {
  if (!Array.isArray(players) || players.length !== 4) {
    throw new Error('Expected four teams in M-League game')
  }
  const teams = players.map((player: unknown) => {
    if (
      !isRecord(player) ||
      typeof player.team !== 'string' ||
      player.team.trim() === ''
    ) {
      throw new Error('Invalid M-League team name')
    }
    // The existing name contributes to the event UID.
    return player.team
      .trim()
      .replace(/^KONAMI\s+麻雀格闘倶楽部$/, 'KONAMI麻雀格闘倶楽部')
  })
  if (new Set(teams).size !== 4) {
    throw new Error('Expected four distinct teams in M-League game')
  }
  return teams.sort((a, b) => {
    const positionA = displayOrder.get(a) ?? displayOrder.size
    const positionB = displayOrder.get(b) ?? displayOrder.size
    return positionA - positionB || a.localeCompare(b, 'ja')
  })
}

export function parseLeagueGames(games: unknown[]): Schedule[] {
  const cards = new Map<
    string,
    { date: string; teams: string[]; desk: number }
  >()
  for (const game of games) {
    if (
      !isRecord(game) ||
      typeof game.desk !== 'number' ||
      !Number.isInteger(game.desk)
    ) {
      throw new Error('Invalid M-League game desk')
    }
    const date = parseGameDate(game.date)
    if (!periodMonths.has(date.slice(0, 7))) continue

    const teams = parseGameTeams(game.players)
    const key = generateUid({ date, teams })
    const card = cards.get(key)
    if (!card || game.desk < card.desk) {
      cards.set(key, { date, teams, desk: game.desk })
    }
  }

  return [...cards.values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.desk - b.desk)
    .map(({ date, teams }) => ({ date, teams }))
}

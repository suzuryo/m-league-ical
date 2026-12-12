import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  mock,
  spyOn,
} from 'bun:test'

import { M_LEAGUE_CONFIG } from '../config'
import { MLeagueScraper } from '../scrapers/m-league-scraper'

const year = M_LEAGUE_CONFIG.periods[0].year
const septemberOpening = `${year}-09-13T15:00:00.000Z`
const october = `${year}-10-01T00:00:00.000Z`
const openingTeams = [
  'EARTH JETS',
  'U-NEXT Pirates',
  '渋谷ABEMAS',
  'KONAMI 麻雀格闘倶楽部',
]
const otherTeams = [
  'BEAST X',
  'セガサミーフェニックス',
  'TEAM RAIDEN / 雷電',
  'EX風林火山',
]

function game(date: string, desk = 0, teams = openingTeams) {
  return { date, desk, players: teams.map((team) => ({ team })) }
}

function response(games: unknown[], phase = 'regular') {
  return {
    games,
    season: { year, phase },
    seasons: [{ phase: 'regular' }],
    stale: false,
  }
}

describe('MLeagueScraper.fetchAll', () => {
  let fetchMock: Mock<(input: Parameters<typeof fetch>[0]) => Promise<Response>>

  beforeEach(() => {
    fetchMock = spyOn(globalThis, 'fetch')
    spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => mock.restore())

  it('公式JSONから日本時間の日付を取り出し、従来のチーム名で両回戦を1件にまとめる', async () => {
    fetchMock.mockResolvedValue(
      Response.json(
        response([
          game(october, 1, otherTeams),
          game(septemberOpening),
          game(october),
          game(septemberOpening, 0, [...openingTeams].reverse()),
          game(`${year + 1}-06-01T00:00:00.000Z`),
        ]),
      ),
    )

    const schedules = await new MLeagueScraper().fetchAll()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        `https://m-league.jp/api/mleague/data?kind=games&year=${year}&phase=regular`,
      ),
    )
    const expectedTeams = [
      'EARTH JETS',
      'KONAMI麻雀格闘倶楽部',
      '渋谷ABEMAS',
      'U-NEXT Pirates',
    ]
    expect(schedules).toEqual([
      { date: `${year}-09-14`, teams: expectedTeams },
      { date: `${year}-10-01`, teams: expectedTeams },
      {
        date: `${year}-10-01`,
        teams: [
          'EX風林火山',
          'セガサミーフェニックス',
          'TEAM RAIDEN / 雷電',
          'BEAST X',
        ],
      },
    ])
  })

  it('掲載されたセミファイナルとファイナルを取り込む', async () => {
    fetchMock.mockImplementation(async (input) => {
      switch (new URL(String(input)).searchParams.get('phase')) {
        case 'semi':
          return Response.json(
            response([game(`${year + 1}-04-06T00:00:00Z`)], 'semi'),
          )
        case 'final':
          return Response.json(
            response([game(`${year + 1}-05-04T00:00:00Z`)], 'final'),
          )
        default:
          return Response.json({
            ...response([game(septemberOpening)]),
            seasons: [
              { phase: 'regular' },
              { phase: 'final' },
              { phase: 'semi' },
            ],
          })
      }
    })

    const schedules = await new MLeagueScraper().fetchAll()

    expect(schedules.map(({ date }) => date)).toEqual([
      `${year}-09-14`,
      `${year + 1}-04-06`,
      `${year + 1}-05-04`,
    ])
  })

  it('未知のチームを含む同じ対戦をまとめ、先の卓順を使う', async () => {
    const extraTeams = ['X Team', 'BEAST X', 'A Team', 'EARTH JETS']
    fetchMock.mockResolvedValue(
      Response.json(
        response([
          game(october, 2, extraTeams),
          game(october, 1),
          game(october, 0, extraTeams),
        ]),
      ),
    )

    const schedules = await new MLeagueScraper().fetchAll()

    expect(schedules).toHaveLength(2)
    expect(schedules[0].teams).toEqual([
      'EARTH JETS',
      'BEAST X',
      'A Team',
      'X Team',
    ])
  })

  it('公開試合がなければ空の一覧を返す', async () => {
    fetchMock.mockResolvedValue(Response.json(response([])))

    await expect(new MLeagueScraper().fetchAll()).resolves.toEqual([])
  })

  it('取得に失敗したシリーズがあれば正常なシリーズも出力に渡さない', async () => {
    fetchMock
      .mockResolvedValueOnce(
        Response.json({
          ...response([game(septemberOpening)]),
          seasons: [{ phase: 'regular' }, { phase: 'semi' }],
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }))

    await expect(new MLeagueScraper().fetchAll()).rejects.toThrow('HTTP 503')
  })

  it.each([
    [null, 'Invalid M-League schedule response'],
    [
      { ...response([]), seasons: undefined },
      'Invalid M-League schedule response',
    ],
    [{ ...response([]), games: {} }, 'Invalid M-League schedule response'],
    [{ ...response([]), stale: true }, 'response is stale'],
    [{ ...response([]), season: null }, 'does not match'],
    [
      { ...response([]), season: { year: year - 1, phase: 'regular' } },
      'does not match',
    ],
    [response([], 'final'), 'does not match'],
    [{ ...response([]), seasons: [null] }, 'Invalid M-League phase'],
    [{ ...response([]), seasons: [{ phase: 3 }] }, 'Invalid M-League phase'],
    [{ ...response([]), seasons: [{ phase: '' }] }, 'Invalid M-League phase'],
  ])('不正な応答を拒否する %#', async (data, error) => {
    fetchMock.mockResolvedValue(Response.json(data))

    await expect(new MLeagueScraper().fetchAll()).rejects.toThrow(error)
  })

  it.each([
    [null, 'Invalid M-League game desk'],
    [{ ...game(october), desk: '0' }, 'Invalid M-League game desk'],
    [game(october, 0.5), 'Invalid M-League game desk'],
    [{ ...game(october), date: 0 }, 'Invalid M-League game date'],
    [game(`${year}-10-01T00:00:00`), 'Invalid M-League game date'],
    [game(`${year}-99-99T00:00:00Z`), 'Invalid M-League game date'],
    [{ ...game(october), players: null }, 'Expected four teams'],
    [game(october, 0, openingTeams.slice(0, 3)), 'Expected four teams'],
    [
      { ...game(october), players: [null, {}, {}, {}] },
      'Invalid M-League team name',
    ],
    [
      { ...game(october), players: [{}, {}, {}, {}] },
      'Invalid M-League team name',
    ],
    [
      game(october, 0, [' ', ...openingTeams.slice(1)]),
      'Invalid M-League team name',
    ],
    [
      game(october, 0, ['EARTH JETS', ...openingTeams.slice(0, 3)]),
      'Expected four distinct teams',
    ],
  ])(
    '不正な試合がある応答から一部の予定を生成しない %#',
    async (record, error) => {
      fetchMock.mockResolvedValue(
        Response.json(response([game(septemberOpening), record])),
      )

      await expect(new MLeagueScraper().fetchAll()).rejects.toThrow(error)
    },
  )
})

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'

import { MTournamentScraper } from '../scrapers/m-tournament-scraper'

const fixture = Bun.file(
  new URL('./fixtures/m-tournament.html', import.meta.url),
)

// フィクスチャは現シーズン (2026) の実HTML。生でマーカー (2026トーナメント) を含む。
const html = await fixture.text()

// マーカーを除去して「前シーズン表示中」を再現する。
const previousSeasonHtml = html.replace('2026トーナメント', '2025トーナメント')

describe('m-tournament-scraper', () => {
  let scraper: MTournamentScraper

  beforeEach(() => {
    scraper = new MTournamentScraper()
  })

  afterEach(() => mock.restore())

  describe('fetch', () => {
    it('HTMLを取得してパースする', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(new Response(html))

      const matches = await scraper.fetch()

      expect(matches.length).toBe(35)
    })

    it('現在シーズンのマーカーが無いHTMLは空配列を返す', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(previousSeasonHtml),
      )

      const consoleSpy = spyOn(console, 'log')

      const matches = await scraper.fetch()

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Site does not yet show 2026 season'),
      )
    })

    it('試合データが存在しないHTMLでは空配列を返す', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('<html><body></body></html>'),
      )

      const consoleSpy = spyOn(console, 'log')

      const matches = await scraper.fetch()

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('No tournament data available'),
      )
    })

    it('HTTPエラーの場合は空配列を返す', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(null, { status: 503 }),
      )

      const consoleSpy = spyOn(console, 'log')

      const matches = await scraper.fetch()

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error fetching tournament schedule'),
        expect.any(Error),
      )
    })

    it('ネットワークエラーの場合は空配列を返す', async () => {
      spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))

      const consoleSpy = spyOn(console, 'log')

      const matches = await scraper.fetch()

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Error fetching tournament schedule'),
        expect.any(Error),
      )
    })

    it('fetchを呼び出すURLはconfigのbaseUrl', async () => {
      const fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(html),
      )

      await scraper.fetch()

      expect(fetchMock).toHaveBeenCalledWith(
        'https://m-tournament.m-league.jp/',
      )
    })
  })
})

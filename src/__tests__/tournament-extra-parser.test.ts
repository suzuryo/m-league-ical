import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'

import { parseExtraData } from '../parsers/tournament-extra-parser'

const FIXTURES_DIR = join(__dirname, './fixtures')
const SAMPLE_FILE = join(FIXTURES_DIR, 'm-tournament-extra-sample.yaml')

describe('tournament-extra-parser', () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'tournament-extra-'))
  })

  afterEach(() => {
    mock.restore()
    rmSync(tempDir, { recursive: true, force: true })
  })

  describe('parseExtraData', () => {
    it('フィクスチャから3件のmatchを読み込む', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      expect(matches.length).toBe(3)
    })

    it('完全なエントリが正しくパースされる', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      expect(matches[0]).toEqual({
        date: '2026-08-15',
        startTime: '190000',
        endTime: '223000',
        stage: '予選1st',
        table: 'C卓',
        players: ['選手A', '選手B', '選手C', '選手D'],
        url: 'https://abema.tv/sample',
      })
    })

    it('startTime欠落時はデフォルト値が入る', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      expect(matches[1].startTime).toBe('190000')
    })

    it('endTimeはstartTimeから3時間30分後', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      for (const match of matches) {
        expect(match.endTime).toBe('223000')
      }
    })

    it('stage/table欠落時は空文字になる', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      expect(matches[2].stage).toBe('')
      expect(matches[2].table).toBe('')
    })

    it('url欠落時はundefined', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      expect(matches[1].url).toBeUndefined()
      expect(matches[2].url).toBeUndefined()
    })

    it('sourceフィールドは結果オブジェクトに含まれない', async () => {
      const matches = await parseExtraData(SAMPLE_FILE)

      for (const match of matches) {
        expect(match).not.toHaveProperty('source')
      }
    })

    it('ファイルが存在しない場合は空配列を返す(ログなし)', async () => {
      const consoleSpy = spyOn(console, 'log')

      const matches = await parseExtraData(join(tempDir, 'nonexistent.yaml'))

      expect(matches).toEqual([])
      expect(consoleSpy).not.toHaveBeenCalled()
    })

    it('matchesが空配列のYAMLは空配列を返す', async () => {
      const file = join(tempDir, 'empty.yaml')
      await Bun.write(file, 'matches: []\n')

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('matchesキーが無いYAMLは空配列を返す', async () => {
      const file = join(tempDir, 'no-matches.yaml')
      await Bun.write(file, 'other: value\n')

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('YAML構文エラーは空配列+ログ出力', async () => {
      const file = join(tempDir, 'broken.yaml')
      await Bun.write(file, 'matches:\n  - date: "broken\n')

      const consoleSpy = spyOn(console, 'log')

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to parse extra data YAML'),
        expect.any(Error),
      )
    })

    it('date欠落エントリはスキップ+ログ', async () => {
      const file = join(tempDir, 'no-date.yaml')
      await Bun.write(file, 'matches:\n  - players: [A, B, C, D]\n')

      const consoleSpy = spyOn(console, 'log')

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Skipped invalid extra data entry'),
        expect.anything(),
      )
    })

    it('players欠落エントリはスキップ', async () => {
      const file = join(tempDir, 'no-players.yaml')
      await Bun.write(file, 'matches:\n  - date: "2026-08-15"\n')

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('players空配列のエントリはスキップ', async () => {
      const file = join(tempDir, 'empty-players.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    players: []\n',
      )

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('playersが非文字列のみのエントリはスキップ', async () => {
      const file = join(tempDir, 'non-string-players.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    players: [123, true, null]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('不正なdate形式のエントリはスキップ', async () => {
      const file = join(tempDir, 'bad-date.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026/08/15"\n    players: [A, B, C, D]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('startTime形式不正のエントリはスキップ', async () => {
      const file = join(tempDir, 'bad-time.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    startTime: "19:00"\n    players: [A, B, C, D]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('override:trueフラグがパースされる', async () => {
      const file = join(tempDir, 'override.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    override: true\n    players: [A, B, C, D]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches.length).toBe(1)
      expect(matches[0].override).toBe(true)
    })

    it('override省略時はoverrideプロパティを持たない', async () => {
      const file = join(tempDir, 'no-override.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    players: [A, B, C, D]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches[0]).not.toHaveProperty('override')
    })

    it('override非booleanのエントリはスキップ', async () => {
      const file = join(tempDir, 'bad-override.yaml')
      await Bun.write(
        file,
        'matches:\n  - date: "2026-08-15"\n    override: "yes"\n    players: [A, B, C, D]\n',
      )

      const matches = await parseExtraData(file)

      expect(matches).toEqual([])
    })

    it('一部不正なエントリがあっても正常なものは取得できる', async () => {
      const file = join(tempDir, 'mixed.yaml')
      await Bun.write(
        file,
        [
          'matches:',
          '  - date: "2026-08-15"',
          '    players: [A, B, C, D]',
          '  - players: [E, F, G, H]',
          '  - date: "2026-08-20"',
          '    players: [I, J, K, L]',
          '',
        ].join('\n'),
      )

      const matches = await parseExtraData(file)

      expect(matches.length).toBe(2)
      expect(matches[0].date).toBe('2026-08-15')
      expect(matches[1].date).toBe('2026-08-20')
    })
  })
})

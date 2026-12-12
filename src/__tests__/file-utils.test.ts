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

import { saveToFile } from '../utils/file-utils'

describe('saveToFile', () => {
  let tempDir: string
  let testFile: string

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'ical-output-'))
    testFile = join(tempDir, 'public', 'test.ics')
  })

  afterEach(() => {
    mock.restore()
    rmSync(tempDir, { recursive: true, force: true })
  })

  it('ディレクトリを作成してファイルを保存する', async () => {
    await saveToFile(testFile, 'Test content')

    expect(await Bun.file(testFile).text()).toBe('Test content')
  })

  it('既存のファイルを上書きする', async () => {
    await saveToFile(testFile, 'First content')
    await saveToFile(testFile, 'Second content')

    expect(await Bun.file(testFile).text()).toBe('Second content')
  })

  it('UTF-8エンコーディングで保存する', async () => {
    const content = 'テスト内容: 日本語テキスト 🎌'
    await saveToFile(testFile, content)

    expect(await Bun.file(testFile).text()).toBe(content)
  })

  it('保存時にログを出力する', async () => {
    const consoleSpy = spyOn(console, 'log')

    await saveToFile(testFile, 'Test content')

    expect(consoleSpy).toHaveBeenCalledWith(`Saved to ${testFile}`)
  })
})

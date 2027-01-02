import { describe, expect, it, vi } from 'vitest'

const nativeFile = vi.hoisted(() => ({
  writeFile: vi.fn(async (_options: { path: string; data: string; directory: string }) => ({
    uri: 'file:///cache/export.json',
  })),
  deleteFile: vi.fn(async (_options: { path: string; directory: string }) => undefined),
  share: vi.fn(async (_options: { url: string }) => undefined),
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
}))
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: { writeFile: nativeFile.writeFile, deleteFile: nativeFile.deleteFile },
}))
vi.mock('@capacitor/share', () => ({ Share: { share: nativeFile.share } }))

import { saveFile } from '../src/files'

describe('native file export', () => {
  it('writes UTF-8 bytes to cache, shares the file, then removes the temporary copy', async () => {
    await saveFile(
      new Blob(['Histórico: São João'], { type: 'text/csv;charset=utf-8' }),
      'history.csv',
    )

    const write = nativeFile.writeFile.mock.calls[0][0] as {
      path: string
      data: string
      directory: string
    }
    const decoded = new TextDecoder().decode(
      Uint8Array.from(atob(write.data), (character) => character.charCodeAt(0)),
    )
    expect(decoded).toBe('Histórico: São João')
    expect(write.path).toMatch(/-history\.csv$/)
    expect(write.directory).toBe('CACHE')
    expect(nativeFile.share).toHaveBeenCalledWith({ url: 'file:///cache/export.json' })
    expect(nativeFile.deleteFile).toHaveBeenCalledWith({
      path: write.path,
      directory: 'CACHE',
    })
  })
})

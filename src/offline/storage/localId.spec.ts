import 'fake-indexeddb/auto'

import Dexie from 'dexie'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findByLocalId, localIdFromClientUuid } from '@/offline/storage/localId'

describe('localIdFromClientUuid', () => {
  it('對同一個 clientUuid 永遠回傳同一個數字', () => {
    const a = localIdFromClientUuid('c-1')
    const b = localIdFromClientUuid('c-1')
    expect(a).toBe(b)
  })

  it('不同 clientUuid 通常對到不同數字', () => {
    expect(localIdFromClientUuid('c-1')).not.toBe(localIdFromClientUuid('c-2'))
  })

  it('永遠回傳負整數，跟真正的伺服器 id（正整數）明確區分', () => {
    expect(localIdFromClientUuid('c-1')).toBeLessThan(0)
    expect(Number.isInteger(localIdFromClientUuid('c-1'))).toBe(true)
  })

  it('空字串也能穩定得到同一個結果', () => {
    expect(localIdFromClientUuid('')).toBe(localIdFromClientUuid(''))
  })
})

describe('localIdFromClientUuid（UUID 48-bit 前綴，NEW-ID-01）', () => {
  it('舊 32-bit hash 會撞號的兩個合法 UUID 得到不同 id', () => {
    expect(localIdFromClientUuid('a70fc76f-b867-442c-8ae1-90eb7b4cab43')).not.toBe(
      localIdFromClientUuid('6037e242-b105-4b9c-92e4-27706f783d64'),
    )
  })

  it('UUID 取前 48 bit 產生安全整數範圍內的負數，大小寫一致', () => {
    const id = localIdFromClientUuid('a70fc76f-b867-442c-8ae1-90eb7b4cab43')
    expect(id).toBe(-(0xa70fc76fb867 + 1))
    expect(Number.isSafeInteger(id)).toBe(true)
    expect(localIdFromClientUuid('A70FC76F-B867-442C-8AE1-90EB7B4CAB43')).toBe(id)
  })

  it('非 UUID 字串的 id 落在 UUID 範圍之外，不會跟 UUID 撞號', () => {
    const id = localIdFromClientUuid('c-1')
    expect(id).toBeLessThan(-(2 ** 48))
    expect(Number.isSafeInteger(id)).toBe(true)
  })
})

describe('findByLocalId', () => {
  const table = new Dexie('local-id-spec')
  table.version(1).stores({ rows: 'clientUuid' })
  const rows = table.table<{ clientUuid: string; name: string }, string>('rows')

  beforeEach(async () => {
    await rows.clear()
  })

  it('以 clientUuid 主鍵前綴查到對應資料，不必整表讀出', async () => {
    await rows.bulkPut([
      { clientUuid: 'a70fc76f-b867-442c-8ae1-90eb7b4cab43', name: 'A' },
      { clientUuid: '6037e242-b105-4b9c-92e4-27706f783d64', name: 'B' },
    ])
    const toArray = vi.spyOn(rows, 'toArray')

    const found = await findByLocalId(
      rows,
      localIdFromClientUuid('6037e242-b105-4b9c-92e4-27706f783d64'),
    )

    expect(found?.name).toBe('B')
    expect(toArray).not.toHaveBeenCalled()
    toArray.mockRestore()
  })

  it('前 48 bit 相同的兩筆（碰撞）回傳 undefined，不猜測可能錯的那筆', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await rows.bulkPut([
      { clientUuid: 'a70fc76f-b867-442c-8ae1-90eb7b4cab43', name: 'A' },
      { clientUuid: 'a70fc76f-b867-4000-8000-000000000000', name: 'A2' },
    ])

    const found = await findByLocalId(
      rows,
      localIdFromClientUuid('a70fc76f-b867-442c-8ae1-90eb7b4cab43'),
    )

    expect(found).toBeUndefined()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('非 UUID 的 clientUuid 仍可查到（逐筆比對）', async () => {
    await rows.bulkPut([{ clientUuid: 'c-1', name: 'legacy' }])

    expect((await findByLocalId(rows, localIdFromClientUuid('c-1')))?.name).toBe('legacy')
    expect(await findByLocalId(rows, -1)).toBeUndefined()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  markTokenRefreshed,
  runWithCrossTabRefreshLock,
  wasTokenRefreshedRecently,
} from './crossTabRefreshLock'

const LAST_REFRESH_KEY = 'william-last-token-refresh-at'

/** 最小可用的 Web Locks 模擬：同名鎖依序執行（像多個分頁排隊） */
function installFakeLocks(): { request: ReturnType<typeof vi.fn> } {
  let tail: Promise<unknown> = Promise.resolve()
  const request = vi.fn(
    (_name: string, _options: unknown, callback: () => Promise<unknown>): Promise<unknown> => {
      const run = tail.then(() => callback())
      tail = run.catch(() => undefined)
      return run
    },
  )
  vi.stubGlobal('navigator', { locks: { request } })
  return { request }
}

describe('crossTabRefreshLock（S6）', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  describe('wasTokenRefreshedRecently', () => {
    it('沒有記錄：false', () => {
      expect(wasTokenRefreshedRecently()).toBe(false)
    })

    it('界線 10 秒：9.9 秒前算最近，剛好 10 秒前與更早不算', () => {
      markTokenRefreshed(100_000)

      expect(wasTokenRefreshedRecently(100_000)).toBe(true)
      expect(wasTokenRefreshedRecently(109_900)).toBe(true)
      expect(wasTokenRefreshedRecently(110_000)).toBe(false)
      expect(wasTokenRefreshedRecently(500_000)).toBe(false)
    })

    it('時間戳在未來（時鐘被調整）或不是數字：不信任，視為沒有', () => {
      localStorage.setItem(LAST_REFRESH_KEY, '999999')
      expect(wasTokenRefreshedRecently(1_000)).toBe(false)

      localStorage.setItem(LAST_REFRESH_KEY, 'not-a-number')
      expect(wasTokenRefreshedRecently()).toBe(false)
    })

    it('localStorage 不可用：只警告並視為沒有，不拋錯（換證仍可進行）', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked')
      })

      expect(wasTokenRefreshedRecently()).toBe(false)
      expect(() => markTokenRefreshed()).not.toThrow()
      expect(warn).toHaveBeenCalledTimes(2)
    })
  })

  describe('runWithCrossTabRefreshLock', () => {
    it('沒有 Web Locks：直接執行並回傳結果', async () => {
      vi.stubGlobal('navigator', {})

      await expect(runWithCrossTabRefreshLock(async () => 'done')).resolves.toBe('done')
    })

    it('使用具名排他鎖，並回傳工作結果；工作拋出的錯誤原樣往外拋', async () => {
      const { request } = installFakeLocks()

      await expect(runWithCrossTabRefreshLock(async () => 42)).resolves.toBe(42)
      expect(request).toHaveBeenCalledWith(
        'fatkai-auth-refresh',
        { mode: 'exclusive' },
        expect.any(Function),
      )

      const failure = new Error('refresh failed')
      await expect(
        runWithCrossTabRefreshLock(async () => {
          throw failure
        }),
      ).rejects.toBe(failure)
    })

    it('多個分頁同時換證：依序執行，後面的看得到前面記錄的換證時間而不再換證', async () => {
      installFakeLocks()
      const refreshCalls: string[] = []
      const refreshIfNeeded = (tab: string) => async (): Promise<string> => {
        if (wasTokenRefreshedRecently()) return `${tab}:skipped`
        await Promise.resolve()
        refreshCalls.push(tab)
        markTokenRefreshed()
        return `${tab}:refreshed`
      }

      const results = await Promise.all([
        runWithCrossTabRefreshLock(refreshIfNeeded('A')),
        runWithCrossTabRefreshLock(refreshIfNeeded('B')),
        runWithCrossTabRefreshLock(refreshIfNeeded('C')),
      ])

      expect(results).toEqual(['A:refreshed', 'B:skipped', 'C:skipped'])
      expect(refreshCalls).toEqual(['A'])
    })
  })
})

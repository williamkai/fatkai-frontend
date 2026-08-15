import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { useAsyncGuard, type UseAsyncGuardReturn } from './useAsyncGuard'

interface MountedGuard {
  guard: UseAsyncGuardReturn
  unmount: () => void
}

function mountGuard(): MountedGuard {
  let captured: UseAsyncGuardReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAsyncGuard()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useAsyncGuard was not created')
  return { guard: captured, unmount: () => wrapper.unmount() }
}

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (e: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useAsyncGuard', () => {
  it('正常情況下回傳 ok: true 與結果值', async () => {
    const { guard, unmount } = mountGuard()

    const result = await guard.run(() => Promise.resolve('value'))

    expect(result).toEqual({ ok: true, value: 'value' })
    unmount()
  })

  it('較新一次 run() 開始後，較舊那次 resolve 時回傳 ok: false（stale）', async () => {
    const { guard, unmount } = mountGuard()
    const first = deferred<string>()

    const staleResult = guard.run(() => first.promise)
    const freshResult = guard.run(() => Promise.resolve('fresh'))

    first.resolve('stale')
    await expect(staleResult).resolves.toEqual({ ok: false })
    await expect(freshResult).resolves.toEqual({ ok: true, value: 'fresh' })
    unmount()
  })

  it('元件卸載後才 resolve，回傳 ok: false，不會套用結果', async () => {
    const { guard, unmount } = mountGuard()
    const pending = deferred<string>()

    const resultPromise = guard.run(() => pending.promise)
    unmount()
    pending.resolve('too-late')

    await expect(resultPromise).resolves.toEqual({ ok: false })
  })

  it('fn() 拋出例外且仍是最新一次時，重新拋出交由呼叫端處理', async () => {
    const { guard, unmount } = mountGuard()
    const error = new Error('boom')

    await expect(guard.run(() => Promise.reject(error))).rejects.toBe(error)
    unmount()
  })

  it('fn() 拋出例外但已過期（更新的 run() 已開始）時，吞掉例外並回傳 ok: false', async () => {
    const { guard, unmount } = mountGuard()
    const pending = deferred<string>()

    const staleResult = guard.run(() => pending.promise)
    void guard.run(() => Promise.resolve('fresh'))
    pending.reject(new Error('stale error'))

    await expect(staleResult).resolves.toEqual({ ok: false })
    unmount()
  })

  it('fn() 拋出例外但元件已卸載時，吞掉例外並回傳 ok: false', async () => {
    const { guard, unmount } = mountGuard()
    const pending = deferred<string>()

    const resultPromise = guard.run(() => pending.promise)
    unmount()
    pending.reject(new Error('unmounted error'))

    await expect(resultPromise).resolves.toEqual({ ok: false })
  })

  it('alive() 只反映元件是否已卸載，不比對 generation：只適合單次呼叫 run() 的流程中途檢查', async () => {
    const { guard, unmount } = mountGuard()

    expect(guard.alive()).toBe(true)
    await guard.run(() => Promise.resolve('a'))
    expect(guard.alive()).toBe(true)

    unmount()
    expect(guard.alive()).toBe(false)
  })

  it('alive() 不會因為有更新一次 run() 開始而變成 false（不是 generation 比對）', async () => {
    const { guard, unmount } = mountGuard()
    const pending = deferred<string>()

    const inFlight = guard.run(() => pending.promise)
    void guard.run(() => Promise.resolve('newer'))
    // 這裡即使已經有更新一次 run() 開始、讓 inFlight 那次變成 stale，alive() 仍是 true——
    // 呼叫端若要判斷「這次 run() 是不是還是最新一次」，要看 run() 回傳的 result.ok，不能靠 alive()。
    expect(guard.alive()).toBe(true)
    pending.resolve('never applied')
    await expect(inFlight).resolves.toEqual({ ok: false })

    unmount()
  })

  it('fn() 收到的 isStale() 供多階段迴圈在 resolve 前提早偵測是否已過期', async () => {
    const { guard, unmount } = mountGuard()
    const staleFlags: boolean[] = []

    const pending = deferred<void>()
    const inFlight = guard.run(async (isStale) => {
      staleFlags.push(isStale())
      await pending.promise
      staleFlags.push(isStale())
      return 'done'
    })

    void guard.run(() => Promise.resolve('newer'))
    pending.resolve()
    await inFlight

    expect(staleFlags).toEqual([false, true])
    unmount()
  })
})

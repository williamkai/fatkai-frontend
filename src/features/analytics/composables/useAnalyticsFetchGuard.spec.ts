import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import { useAnalyticsFetchGuard, type UseAnalyticsFetchGuardReturn } from './useAnalyticsFetchGuard'

interface Mounted {
  state: UseAnalyticsFetchGuardReturn
  unmount: () => void
}

function mountGuard(): Mounted {
  let captured: UseAnalyticsFetchGuardReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAnalyticsFetchGuard()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useAnalyticsFetchGuard did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAnalyticsFetchGuard（收斂三個 analytics composable 重複的 loading/hasFetched 收尾樣板，L-ANALYTICS-01 迴歸測試）', () => {
  it('成功時回傳 { ok: true, value } 並呼叫 onSettle()', async () => {
    const { state, unmount } = mountGuard()
    const onSettle = vi.fn()

    const result = await state.run(() => Promise.resolve('data'), onSettle)

    expect(result).toEqual({ ok: true, value: 'data' })
    expect(onSettle).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('較舊呼叫被較新一次取代（過期）時，onSettle() 不會被呼叫，避免蓋掉較新那次還在進行中的狀態', async () => {
    const { state, unmount } = mountGuard()
    const onSettleA = vi.fn()
    const onSettleB = vi.fn()
    let resolveA: (value: string) => void = () => {}
    const pendingA = new Promise<string>((resolve) => {
      resolveA = resolve
    })

    const callA = state.run(() => pendingA, onSettleA)
    const callB = state.run(() => Promise.resolve('b'), onSettleB)
    await callB
    expect(onSettleB).toHaveBeenCalledTimes(1)

    resolveA('a')
    const resultA = await callA

    expect(resultA).toEqual({ ok: false })
    expect(onSettleA).not.toHaveBeenCalled()
    unmount()
  })

  it('fn() 拋出例外且仍是最新一次呼叫時，onSettle() 仍會被呼叫、例外原樣往外拋', async () => {
    const { state, unmount } = mountGuard()
    const onSettle = vi.fn()
    const error = new Error('boom')

    await expect(state.run(() => Promise.reject(error), onSettle)).rejects.toBe(error)

    expect(onSettle).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('fn() 拋出例外但已經是過期呼叫時，例外被吞掉（回傳 ok:false）且 onSettle() 不會被呼叫', async () => {
    const { state, unmount } = mountGuard()
    const onSettleStale = vi.fn()
    const onSettleLatest = vi.fn()
    let rejectStale: (reason: unknown) => void = () => {}
    const pendingStale = new Promise<string>((_resolve, reject) => {
      rejectStale = reject
    })

    const staleCall = state.run(() => pendingStale, onSettleStale)
    const latestCall = state.run(() => Promise.resolve('latest'), onSettleLatest)
    await latestCall

    rejectStale(new Error('stale error'))
    const staleResult = await staleCall

    expect(staleResult).toEqual({ ok: false })
    expect(onSettleStale).not.toHaveBeenCalled()
    unmount()
  })
})

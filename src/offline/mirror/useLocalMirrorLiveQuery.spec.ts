import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import { useLocalMirrorLiveQuery } from './useLocalMirrorLiveQuery'

const mocks = vi.hoisted(() => ({ error: vi.fn() }))

vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

async function waitUntil(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error('waitUntil: condition never became true')
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

function row(clientUuid: string): BodyMetricMirrorRecord {
  return { clientUuid } as BodyMetricMirrorRecord
}

function mountQuery(enabled: Ref<boolean>, onDisabled = vi.fn()) {
  const records = ref<BodyMetricMirrorRecord[]>([])
  const onSubscribe = vi.fn()
  const wrapper = mount(
    defineComponent({
      setup() {
        useLocalMirrorLiveQuery({
          enabled,
          query: () => offlineDb.bodyMetricMirror.toArray(),
          next: (value) => {
            records.value = value
          },
          errorMessage: '[spec] 讀取本地鏡像失敗',
          onSubscribe,
          onDisabled,
        })
        return () => h('div')
      },
    }),
  )
  return { records, onSubscribe, onDisabled, wrapper }
}

describe('useLocalMirrorLiveQuery', () => {
  beforeEach(async () => {
    await offlineDb.bodyMetricMirror.clear()
  })

  it('掛載時為本機模式就訂閱', async () => {
    await offlineDb.bodyMetricMirror.put(row('a'))
    const { records, onSubscribe, wrapper } = mountQuery(ref(true))

    await waitUntil(() => records.value.length === 1)
    expect(onSubscribe).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('頁面開著時從線上切到本機，會補上訂閱而不是停在空陣列（X-OPT-02）', async () => {
    await offlineDb.bodyMetricMirror.put(row('a'))
    const enabled = ref(false)
    const { records, onSubscribe, wrapper } = mountQuery(enabled)
    await flushPromises()
    expect(onSubscribe).not.toHaveBeenCalled()

    enabled.value = true

    await waitUntil(() => records.value.length === 1)
    expect(onSubscribe).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('從本機切回線上時退訂並通知呼叫端改抓線上資料', async () => {
    const enabled = ref(true)
    const { records, onDisabled, wrapper } = mountQuery(enabled)
    await flushPromises()

    enabled.value = false
    await flushPromises()
    await offlineDb.bodyMetricMirror.put(row('late'))
    await new Promise((resolve) => setTimeout(resolve, 20))
    await flushPromises()

    expect(onDisabled).toHaveBeenCalledTimes(1)
    expect(records.value).toEqual([])
    wrapper.unmount()
  })

  it('L-011：本機讀取 reject 時顯示提示並暴露 error 狀態，retry 後恢復讀取', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const records = ref<BodyMetricMirrorRecord[]>([])
    let failNext = true
    let captured: ReturnType<typeof useLocalMirrorLiveQuery> | null = null
    const wrapper = mount(
      defineComponent({
        setup() {
          captured = useLocalMirrorLiveQuery({
            enabled: ref(true),
            query: async () => {
              if (failNext) throw new Error('IndexedDB read failed')
              return offlineDb.bodyMetricMirror.toArray()
            },
            next: (value) => {
              records.value = value
            },
            errorMessage: '[spec] 讀取本地鏡像失敗',
            errorToast: '讀取本機資料失敗（spec）',
          })
          return () => h('div')
        },
      }),
    )
    await offlineDb.bodyMetricMirror.put(row('a'))
    await waitUntil(() => captured?.error.value !== null)

    expect(mocks.error).toHaveBeenCalledWith('讀取本機資料失敗（spec）')
    expect(records.value).toEqual([])

    failNext = false
    captured!.retry()
    await waitUntil(() => records.value.length === 1)

    expect(captured!.error.value).toBeNull()
    warn.mockRestore()
    wrapper.unmount()
  })

  it('卸載後退訂，之後的模式變動不再訂閱', async () => {
    const enabled = ref(false)
    const { onSubscribe, wrapper } = mountQuery(enabled)
    wrapper.unmount()

    enabled.value = true
    await flushPromises()

    expect(onSubscribe).not.toHaveBeenCalled()
  })
})

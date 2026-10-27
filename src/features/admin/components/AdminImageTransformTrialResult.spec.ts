import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UseImageTransformDetailReturn } from '@/features/image-transform/composables/useImageTransformDetail'
import { createJob } from '@/features/image-transform/test/fixtures'
import { ElButtonStub, SlotStub } from '../test/componentStubs'
import AdminImageTransformTrialResult from './AdminImageTransformTrialResult.vue'

type ResultState = Pick<
  UseImageTransformDetailReturn,
  'job' | 'isLoading' | 'notFound' | 'isPollInterrupted' | 'isRefreshing' | 'refreshJob'
>

const mocks = vi.hoisted(() => ({ createState: vi.fn<(jobId: number) => ResultState>() }))
vi.mock('@/features/image-transform/composables/useImageTransformDetail', () => ({
  useImageTransformDetail: mocks.createState,
}))

function setState(): ResultState {
  const state: ResultState = {
    job: ref(null),
    isLoading: ref(false),
    notFound: ref(false),
    isPollInterrupted: ref(false),
    isRefreshing: ref(false),
    refreshJob: vi.fn<() => Promise<void>>().mockResolvedValue(undefined),
  }
  mocks.createState.mockReturnValue(state)
  return state
}

function mountResult(): ReturnType<typeof mount> {
  return mount(AdminImageTransformTrialResult, {
    props: { jobId: 12 },
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseLoading: true,
        ElAlert: true,
        ElTag: SlotStub,
        ElButton: ElButtonStub,
        ElIcon: SlotStub,
        IEpRefresh: true,
        ImageTransformCompare: true,
      },
    },
  })
}

enableAutoUnmount(afterEach)
afterEach(() => vi.clearAllMocks())

describe('AdminImageTransformTrialResult', () => {
  it('以 jobId 讀取詳情，載入與找不到時不顯示比較結果', async () => {
    const state = setState()
    state.isLoading.value = true
    const wrapper = mountResult()
    expect(mocks.createState).toHaveBeenCalledWith(12)
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'ImageTransformCompare' }).exists()).toBe(false)
    state.isLoading.value = false
    state.notFound.value = true
    await flushPromises()
    expect(wrapper.getComponent({ name: 'ElAlert' }).attributes('title')).toBe('找不到這筆試跑紀錄')
    expect(wrapper.find('h3').exists()).toBe(false)
  })

  it('pending 顯示 seed 與處理提示，輪詢中斷可手動重新整理並顯示 loading', async () => {
    const state = setState()
    state.job.value = createJob({ is_trial: true, style: null })
    const wrapper = mountResult()
    expect(wrapper.text()).toContain('試跑 #12')
    expect(wrapper.text()).toContain('seed 123456')
    expect(wrapper.text()).toContain('處理中，完成後會自動顯示結果')
    state.isPollInterrupted.value = true
    state.isRefreshing.value = true
    await flushPromises()
    expect(wrapper.text()).toContain('暫時無法更新處理狀態')
    expect(wrapper.get('button').attributes('data-loading')).toBe('true')
    await wrapper.get('button').trigger('click')
    expect(state.refreshJob).toHaveBeenCalledOnce()
    expect(wrapper.findComponent({ name: 'ImageTransformCompare' }).exists()).toBe(false)
  })

  it.each(['worker 拒絕處理', null])(
    'failed 顯示後端訊息或 fallback，缺少 seed 時隱藏並仍提供原圖比較：%s',
    (message: string | null) => {
      const state = setState()
      state.job.value = createJob({ status: 'failed', error_message: message, params: null })
      const wrapper = mountResult()
      expect(wrapper.getComponent({ name: 'ElAlert' }).attributes('title')).toBe(
        message ?? '轉換失敗',
      )
      expect(wrapper.text()).not.toContain('seed')
      expect(wrapper.getComponent({ name: 'ImageTransformCompare' }).vm.$attrs).toMatchObject({
        'source-url': '/v1/files/public/source.jpg',
        'result-url': null,
      })
    },
  )

  it('succeeded 直接呈現原圖／結果網址，沒有重整按鈕或錯誤警示', () => {
    const state = setState()
    state.job.value = createJob({ status: 'succeeded', result_url: '/result.png' })
    const wrapper = mountResult()
    expect(wrapper.getComponent({ name: 'ImageTransformCompare' }).attributes('result-url')).toBe(
      '/result.png',
    )
    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'ElAlert' }).exists()).toBe(false)
  })
})

import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createJob } from '../test/fixtures'
import ImageTransformDetailView from './ImageTransformDetailView.vue'

const mocks = vi.hoisted(() => ({
  useDetail: vi.fn(),
  handleDelete: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}))

vi.mock('../composables/useImageTransformDetail', () => ({
  useImageTransformDetail: mocks.useDetail,
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '12' } }),
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
}))

function mountView(): ReturnType<typeof mount> {
  return mount(ImageTransformDetailView, {
    global: {
      stubs: {
        BaseCard: { template: '<div><slot /></div>' },
        BaseLoading: true,
        BaseEmptyState: true,
        ElButton: {
          props: ['disabled', 'loading'],
          template: '<button :disabled="disabled || loading"><slot /></button>',
        },
        ElTag: true,
        ElAlert: true,
        ElIcon: true,
        IEpArrowLeft: true,
        IEpLoading: true,
        IEpRefresh: true,
        ImageTransformPicture: true,
        ImageTransformCompare: true,
      },
    },
  })
}

describe('ImageTransformDetailView 刪除導頁', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.useDetail.mockReturnValue({
      job: ref(createJob({ status: 'failed' })),
      isLoading: ref(false),
      notFound: ref(false),
      isPollInterrupted: ref(false),
      isRefreshing: ref(false),
      isDeleting: ref(false),
      refreshJob: vi.fn(),
      handleDelete: mocks.handleDelete,
    })
    mocks.replace.mockResolvedValue(undefined)
  })

  it('刪除成功後取代詳情路由，返回紀錄列表', async () => {
    mocks.handleDelete.mockResolvedValue(true)
    const wrapper = mountView()

    await wrapper.get('button[aria-label="刪除轉換紀錄 #12"]').trigger('click')
    await flushPromises()

    expect(mocks.handleDelete).toHaveBeenCalledTimes(1)
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'ImageTransformHome' })
    wrapper.unmount()
  })

  it('刪除等待期間已離開詳情頁時，回應回來不再導頁', async () => {
    let resolveDelete: (value: boolean) => void = () => {}
    mocks.handleDelete.mockReturnValue(
      new Promise<boolean>((resolve) => {
        resolveDelete = resolve
      }),
    )
    const wrapper = mountView()

    await wrapper.get('button[aria-label="刪除轉換紀錄 #12"]').trigger('click')
    wrapper.unmount()
    resolveDelete(true)
    await flushPromises()

    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('取消或刪除失敗時留在詳情頁', async () => {
    mocks.handleDelete.mockResolvedValue(false)
    const wrapper = mountView()

    await wrapper.get('button[aria-label="刪除轉換紀錄 #12"]').trigger('click')
    await flushPromises()

    expect(mocks.replace).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('處理中的 Job 停用刪除按鈕', async () => {
    mocks.useDetail.mockReturnValue({
      ...mocks.useDetail(),
      job: ref(createJob()),
    })
    const wrapper = mountView()
    const button = wrapper.get('button[aria-label="刪除轉換紀錄 #12"]')

    await button.trigger('click')

    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toContain('等待轉換')
    expect(mocks.handleDelete).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('找不到紀錄時顯示空狀態而非詳情', () => {
    mocks.useDetail.mockReturnValue({
      ...mocks.useDetail(),
      job: ref(null),
      notFound: ref(true),
    })
    const wrapper = mountView()

    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(true)
    expect(wrapper.find('button[aria-label="刪除轉換紀錄 #12"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('處理中可手動重新整理，且仍在處理中不提供「再轉一次」', async () => {
    const refreshJob = vi.fn()
    mocks.useDetail.mockReturnValue({
      ...mocks.useDetail(),
      job: ref(createJob({ status: 'pending' })),
      refreshJob,
    })
    const wrapper = mountView()

    const refresh = wrapper.findAll('button').find((button) => button.text().includes('重新整理'))
    await refresh?.trigger('click')

    expect(refreshJob).toHaveBeenCalledOnce()
    expect(wrapper.text()).not.toContain('用相同設定再轉一次')
    wrapper.unmount()
  })

  it('成功的紀錄可帶著原風格與參數回首頁再轉一次', async () => {
    mocks.useDetail.mockReturnValue({
      ...mocks.useDetail(),
      job: ref(createJob({ status: 'succeeded', result_url: '/v1/files/public/result.jpg' })),
    })
    const wrapper = mountView()

    const again = wrapper.findAll('button').find((button) => button.text().includes('再轉一次'))
    await again?.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({
      name: 'ImageTransformHome',
      query: expect.objectContaining({ style_id: '1', steps: '25', seed: '123456' }),
    })
    wrapper.unmount()
  })
})

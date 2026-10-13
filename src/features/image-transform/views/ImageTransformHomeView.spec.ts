import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createJob } from '../test/fixtures'
import ImageTransformHomeView from './ImageTransformHomeView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  submit: vi.fn(),
  handleDelete: vi.fn(),
  fetchData: vi.fn(),
  useImageTransformCreate: vi.fn(),
}))
const route = reactive({ query: {} as Record<string, string> })

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push: mocks.push }),
}))

const list = ref([createJob({ id: 5 })])
vi.mock('../composables/useImageTransformList', () => ({
  useImageTransformList: () => ({
    list,
    total: ref(1),
    queryParams: reactive({ page: 1, per_page: 20 }),
    isLoading: ref(false),
    fetchData: mocks.fetchData,
    deletingId: ref(null),
    handleDelete: mocks.handleDelete,
    isPendingLimitReached: computed(() => false),
  }),
}))
vi.mock('../composables/useImageTransformCreate', () => ({
  useImageTransformCreate: (preset: unknown) => mocks.useImageTransformCreate(preset),
}))

const UploadFormStub = defineComponent({
  name: 'ImageTransformUploadForm',
  props: ['initialAdvancedOpen'],
  emits: ['submit'],
  setup:
    (_props, { emit }) =>
    () =>
      h('button', { onClick: () => emit('submit') }, 'submit'),
})
const JobCardStub = defineComponent({
  name: 'ImageTransformJobCard',
  props: ['job'],
  emits: ['open', 'delete'],
  setup:
    (props, { emit }) =>
    () =>
      h('div', [
        h('button', { 'data-test': 'open', onClick: () => emit('open', props.job.id) }),
        h('button', { 'data-test': 'delete', onClick: () => emit('delete', props.job.id) }),
      ]),
})

function mountView(): ReturnType<typeof mount> {
  return mount(ImageTransformHomeView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BasePagination: true,
        BaseEmptyState: { template: '<p data-test="empty">empty</p>' },
        ImageTransformUploadForm: UploadFormStub,
        ImageTransformJobCard: JobCardStub,
      },
    },
  })
}

describe('圖片轉換首頁', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.query = {}
    list.value = [createJob({ id: 5 })]
    mocks.useImageTransformCreate.mockReturnValue({
      selectedFile: ref(null),
      previewUrl: ref(null),
      styles: ref([]),
      limits: ref(null),
      isOptionsLoading: ref(false),
      isOptionsError: ref(false),
      styleId: ref(null),
      params: ref({}),
      isSubmitting: ref(false),
      fetchOptions: vi.fn(),
      selectStyle: vi.fn(),
      resetParams: vi.fn(),
      selectFile: vi.fn(),
      clearFile: vi.fn(),
      submit: mocks.submit,
    })
  })

  it('送出成功後導向該筆轉換詳情', async () => {
    mocks.submit.mockResolvedValue(createJob({ id: 77 }))
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith({
        name: 'ImageTransformDetail',
        params: { id: 77 },
      }),
    )
  })

  it('送出失敗（submit 回 null）時不導頁', async () => {
    mocks.submit.mockResolvedValue(null)
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(mocks.submit).toHaveBeenCalled())
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('紀錄卡片開啟導向詳情、刪除委派給 composable', async () => {
    const wrapper = mountView()
    await wrapper.get('[data-test="open"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'ImageTransformDetail', params: { id: 5 } })
    expect(mocks.handleDelete).toHaveBeenCalledWith(5)
  })

  it('沒有紀錄時顯示空狀態，不渲染卡片', () => {
    list.value = []
    const wrapper = mountView()
    expect(wrapper.find('[data-test="empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="open"]').exists()).toBe(false)
  })

  it('沒有 preset query 時進階設定預設收合', () => {
    const wrapper = mountView()
    expect(
      wrapper.getComponent({ name: 'ImageTransformUploadForm' }).props('initialAdvancedOpen'),
    ).toBe(false)
    expect(mocks.useImageTransformCreate).toHaveBeenCalledWith(null)
  })
})

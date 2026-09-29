import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BasePaginationStub, ElButtonStub } from '../test/componentStubs'
import { createAdminFile } from '../test/fixtures'
import type { AdminFileItem, FileBoundStatus } from '../types'
import AdminFileCard from '../components/AdminFileCard.vue'
import AdminFileView from './AdminFileView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  copyFileUrl: vi.fn(),
  createState: vi.fn(),
  deleteFile: vi.fn(),
  purgeOrphans: vi.fn(),
  searchByKeyword: vi.fn(),
  setBoundStatus: vi.fn(),
  setMediaType: vi.fn(),
  setPurpose: vi.fn(),
  uploadFile: vi.fn(),
}))

vi.mock('../composables/useAdminFile', () => ({
  useAdminFile: () => mocks.createState(),
}))

/** 兩個 el-segmented 靠 aria-label 區分，change 事件各自送出對應的值。 */
function createSegmentedStub(): ReturnType<typeof defineComponent> {
  return defineComponent({
    name: 'ElSegmented',
    inheritAttrs: false,
    emits: {
      change: (value: string): boolean => value.length > 0,
    },
    setup(_, { attrs, emit }) {
      const isBoundFilter = attrs['aria-label'] === '檔案綁定狀態篩選'

      return () =>
        h('button', {
          ...attrs,
          'data-test': isBoundFilter ? 'bound-filter' : 'media-filter',
          onClick: () => emit('change', isBoundFilter ? 'orphan' : 'video'),
        })
    },
  })
}

function setState(
  status: FileBoundStatus = 'all',
  hasData = true,
  fileOverrides: Partial<AdminFileItem> = {},
): AdminFileItem {
  const file = createAdminFile(fileOverrides)
  mocks.createState.mockReturnValue({
    changePage: mocks.changePage,
    copyFileUrl: mocks.copyFileUrl,
    currentPageOrphanCount: ref(hasData ? 1 : 0),
    deleteFile: mocks.deleteFile,
    deletingFileId: ref(null),
    headerSummary: ref(status === 'orphan' ? '共 1 個孤兒檔案' : '共 1 個檔案'),
    isDeleting: ref(false),
    isLoading: ref(false),
    isPurging: ref(false),
    isUpdatingPurpose: ref(false),
    isUploading: ref(false),
    keywordInput: ref(''),
    list: ref(hasData ? [file] : []),
    purgeOrphans: mocks.purgeOrphans,
    queryParams: reactive({ bound_status: status, media_type: null, page: 1, per_page: 24 }),
    searchByKeyword: mocks.searchByKeyword,
    setBoundStatus: mocks.setBoundStatus,
    setMediaType: mocks.setMediaType,
    setPurpose: mocks.setPurpose,
    total: ref(hasData ? 1 : 0),
    uploadFile: mocks.uploadFile,
  })
  return file
}

function mountView(): ReturnType<typeof mount> {
  return mount(AdminFileView, {
    global: {
      components: { AdminFileCard },
      stubs: {
        BaseEmptyState: true,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: BasePaginationStub,
        ElButton: ElButtonStub,
        ElDialog: true,
        ElIcon: true,
        ElInput: ElInputWithAppendStub,
        ElSegmented: createSegmentedStub(),
        ElTag: true,
      },
    },
  })
}

// 需要渲染 append slot（檔名搜尋按鈕在裡面），共用的 ElInputStub 只渲染單一 <input>
const ElInputWithAppendStub = defineComponent({
  name: 'ElInput',
  inheritAttrs: false,
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit, slots }) {
    return () =>
      h('div', [
        h('input', {
          ...attrs,
          value: props.modelValue,
          onInput: (event: Event) =>
            emit('update:modelValue', (event.target as HTMLInputElement).value),
        }),
        slots.append?.(),
      ])
  },
})

describe('AdminFileView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('以卡片呈現檔案並提供複製網址與刪除操作', async () => {
    const file = setState()
    const wrapper = mountView()

    expect(wrapper.text()).toContain('本頁有 1 個孤兒檔案')
    expect(wrapper.find('img[alt="cover.png"]').exists()).toBe(true)

    const copy = wrapper.findAll('button').find((button) => button.text() === '複製網址')
    await copy?.trigger('click')
    expect(mocks.copyFileUrl).toHaveBeenCalledWith(file)

    await wrapper.get('button[aria-label="刪除檔案 cover.png"]').trigger('click')
    expect(mocks.deleteFile).toHaveBeenCalledWith(file)
  })

  it('L-059：檔名搜尋按鈕（只有圖示）有 accessible name', () => {
    setState()
    const wrapper = mountView()

    expect(wrapper.find('button[aria-label="搜尋檔名"]').exists()).toBe(true)
  })

  it('影片檔案以 video 呈現而非 img', () => {
    setState('all', true, { file_type: 'video/mp4', filename: 'clip.mp4' })
    const wrapper = mountView()

    expect(wrapper.find('video').exists()).toBe(true)
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('一般附件可收編為素材庫，素材庫可退回附件', async () => {
    const attachment = setState()
    let wrapper = mountView()

    const toLibrary = wrapper.findAll('button').find((button) => button.text() === '轉為素材庫')
    await toLibrary?.trigger('click')
    expect(mocks.setPurpose).toHaveBeenCalledWith(attachment, 'library')

    const library = setState('library', true, { purpose: 'library' })
    wrapper = mountView()

    const toAttachment = wrapper.findAll('button').find((button) => button.text() === '退回附件')
    await toAttachment?.trigger('click')
    expect(mocks.setPurpose).toHaveBeenCalledWith(library, 'attachment')
  })

  it('綁定篩選、型別篩選與分頁轉送 composable 且控制項有名稱', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('[data-test="bound-filter"]').trigger('click')
    await wrapper.get('[data-test="media-filter"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(wrapper.find('[aria-label="檔案綁定狀態篩選"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="檔案型別篩選"]').exists()).toBe(true)
    expect(mocks.setBoundStatus).toHaveBeenCalledWith('orphan')
    expect(mocks.setMediaType).toHaveBeenCalledWith('video')
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('選擇檔案後轉送上傳並清空 input 以便重選同一個檔案', async () => {
    setState()
    const wrapper = mountView()

    const input = wrapper.get('input[type="file"]')
    const file = new File(['x'], 'new.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file] })

    await input.trigger('change')

    expect(mocks.uploadFile).toHaveBeenCalledWith(file)
    expect((input.element as HTMLInputElement).value).toBe('')
  })

  it('孤兒篩選有資料時提供全系統清理操作', async () => {
    setState('orphan')
    const wrapper = mountView()
    const purge = wrapper.findAll('button').find((button) => button.text().includes('清除孤兒檔案'))

    expect(purge).toBeDefined()
    await purge?.trigger('click')
    expect(mocks.purgeOrphans).toHaveBeenCalledTimes(1)
  })
})

import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BasePaginationStub,
  createTableColumnStub,
  ElButtonStub,
  SlotStub,
} from '../test/componentStubs'
import { createAdminFile } from '../test/fixtures'
import AdminFileView from './AdminFileView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  deleteFile: vi.fn(),
  purgeOrphans: vi.fn(),
  setBoundStatus: vi.fn(),
}))

vi.mock('../composables/useAdminFile', () => ({
  useAdminFile: () => mocks.createState(),
}))

const ElSegmentedStub = defineComponent({
  name: 'ElSegmented',
  inheritAttrs: false,
  emits: {
    change: (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-test': 'bound-filter',
        onClick: () => emit('change', 'orphan'),
      })
  },
})

function setState(
  status: 'all' | 'bound' | 'orphan' = 'all',
  hasData = true,
): ReturnType<typeof createAdminFile> {
  const file = createAdminFile()
  mocks.createState.mockReturnValue({
    changePage: mocks.changePage,
    currentPageOrphanCount: ref(hasData ? 1 : 0),
    deleteFile: mocks.deleteFile,
    deletingFileId: ref(null),
    headerSummary: ref(status === 'orphan' ? '共 1 個孤兒檔案' : '共 1 個檔案'),
    isDeleting: ref(false),
    isLoading: ref(false),
    isPurging: ref(false),
    list: ref(hasData ? [file] : []),
    purgeOrphans: mocks.purgeOrphans,
    queryParams: reactive({ bound_status: status, page: 1, per_page: 20 }),
    setBoundStatus: mocks.setBoundStatus,
    total: ref(hasData ? 1 : 0),
  })
  return file
}

function mountView(file: ReturnType<typeof createAdminFile>): ReturnType<typeof mount> {
  return mount(AdminFileView, {
    global: {
      stubs: {
        BaseEmptyState: true,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: BasePaginationStub,
        ElButton: ElButtonStub,
        ElIcon: true,
        ElSegmented: ElSegmentedStub,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(file),
        ElTag: SlotStub,
      },
    },
  })
}

describe('AdminFileView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('呈現檔案摘要、具名稱預覽與刪除操作', async () => {
    const file = setState()
    const wrapper = mountView(file)

    expect(wrapper.text()).toContain('本頁有 1 個孤兒檔案')
    expect(wrapper.find('a[aria-label="預覽檔案 cover.png"]').exists()).toBe(true)
    await wrapper.get('button[aria-label="刪除檔案 cover.png"]').trigger('click')
    expect(mocks.deleteFile).toHaveBeenCalledWith(9)
  })

  it('綁定篩選與分頁轉送 composable 且控制項有名稱', async () => {
    const file = setState()
    const wrapper = mountView(file)

    await wrapper.get('[data-test="bound-filter"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(wrapper.find('[aria-label="檔案綁定狀態篩選"]').exists()).toBe(true)
    expect(mocks.setBoundStatus).toHaveBeenCalledWith('orphan')
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('孤兒篩選有資料時提供全系統清理操作', async () => {
    const file = setState('orphan')
    const wrapper = mountView(file)
    const purge = wrapper.findAll('button').find((button) => button.text().includes('清除孤兒檔案'))

    expect(purge).toBeDefined()
    await purge?.trigger('click')
    expect(mocks.purgeOrphans).toHaveBeenCalledTimes(1)
  })
})

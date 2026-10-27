import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ref } from 'vue'

import { SystemModuleCode } from '@/core/types'
import { createPublicNoteRead } from '@/features/note/test/fixtures'
import type { NotePublicRead } from '@/features/note/types'
import { GUIDE_EXTRA_ENTRIES, GUIDE_MODULES } from '../data/guideModules'
import HomeModuleOverview from './HomeModuleOverview.vue'

const mocks = vi.hoisted(() => ({
  info: vi.fn(),
  loadGuideNotes: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: { info: mocks.info },
}))

vi.mock('@/features/note/composables/usePublicGuideNotes', () => ({
  usePublicGuideNotes: () => ({
    guideNotes: ref<NotePublicRead[]>([]),
    isLoading: ref(false),
    loadGuideNotes: mocks.loadGuideNotes,
  }),
}))

const stubPage = { template: '<div />' }

const createTestRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: stubPage },
      { path: '/guide', name: 'Guide', component: stubPage },
      ...GUIDE_MODULES.flatMap(({ guideLink }) =>
        guideLink
          ? [{ path: `/guide/${guideLink.name}`, name: guideLink.name, component: stubPage }]
          : [],
      ),
      { path: '/articles/:id', name: 'PublicNoteDetail', component: stubPage },
    ],
  })

const mountOverview = async () => {
  const router = createTestRouter()
  await router.push('/')
  const wrapper = mount(HomeModuleOverview, { global: { plugins: [router] } })
  return { wrapper, router }
}

const cardLink = (wrapper: Awaited<ReturnType<typeof mountOverview>>['wrapper'], title: string) =>
  wrapper.get(`a[aria-label="${title}：前往指南"]`)

describe('HomeModuleOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.loadGuideNotes.mockResolvedValue([])
  })

  it('依紀錄、資料庫、其他分組列出所有模組，整張卡片的 href 是對應的寫死指南', async () => {
    const { wrapper, router } = await mountOverview()

    expect(wrapper.text()).toContain('所有功能')
    expect(wrapper.text()).toContain('開始紀錄')
    expect(wrapper.text()).toContain('建立自己的資料')
    expect(wrapper.text()).toContain('其他工具')
    const cards = wrapper.findAll('a[aria-label$="：前往指南"]')
    expect(cards).toHaveLength(GUIDE_MODULES.length + GUIDE_EXTRA_ENTRIES.length)
    GUIDE_MODULES.forEach(({ guideLink, summary }) => {
      expect(wrapper.text()).toContain(summary)
      const expectedHref = router.resolve(guideLink ?? { name: 'Guide' }).href
      expect(wrapper.html()).toContain(`href="${expectedHref}"`)
    })
    expect(
      wrapper.findAll('img').every((image) => image.attributes('aria-hidden') === 'true'),
    ).toBe(true)
  })

  it('點擊卡片時依模組代碼查導覽文章，有文章就跳第一篇', async () => {
    mocks.loadGuideNotes.mockResolvedValue([
      createPublicNoteRead({ id: 31 }),
      createPublicNoteRead({ id: 32 }),
    ])
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '飲食紀錄模組').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith(SystemModuleCode.DIET_LOG, expect.anything())
    expect(router.currentRoute.value.fullPath).toBe('/articles/31')
  })

  it('沒有導覽文章或讀取失敗（回空陣列）時退回寫死的指南頁', async () => {
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '飲食紀錄模組').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('guide-diet')
  })

  it('帶修飾鍵點擊時交給瀏覽器處理，不查導覽文章', async () => {
    const { wrapper } = await mountOverview()

    await cardLink(wrapper, '飲食紀錄模組').trigger('click', { ctrlKey: true })

    expect(mocks.loadGuideNotes).not.toHaveBeenCalled()
  })

  it('所有系統模組都會出現卡片，尚未撰寫導覽的模組顯示預設簡介', async () => {
    const { wrapper } = await mountOverview()

    expect(wrapper.findAll('a[aria-label$="：前往指南"]')).toHaveLength(
      Object.values(SystemModuleCode).length + GUIDE_EXTRA_ENTRIES.length,
    )
    expect(wrapper.text()).toContain('這個模組的導覽介紹還在撰寫中。')
  })

  it('沒有導覽文章也沒有寫死指南頁時，留在原頁並提示尚未撰寫', async () => {
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '記帳理財模組').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith(SystemModuleCode.FINANCE, expect.anything())
    expect(mocks.info).toHaveBeenCalledWith('這個模組的導覽介紹還在撰寫中')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('沒有寫死指南頁的模組只要後端有導覽文章，仍可跳轉', async () => {
    mocks.loadGuideNotes.mockResolvedValue([createPublicNoteRead({ id: 77 })])
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '記帳理財模組').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/articles/77')
    expect(mocks.info).not.toHaveBeenCalled()
  })

  it('讀取導覽失敗且有寫死指南頁時，以失敗提示文字查詢並退回寫死頁', async () => {
    mocks.loadGuideNotes.mockResolvedValue(null)
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '飲食紀錄模組').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith(SystemModuleCode.DIET_LOG, {
      errorMessage: '讀取最新導覽失敗，已改用內建指南',
    })
    expect(router.currentRoute.value.name).toBe('guide-diet')
  })

  it('讀取導覽失敗且沒有寫死指南頁時，留在原頁且不重複提示「撰寫中」', async () => {
    mocks.loadGuideNotes.mockResolvedValue(null)
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '記帳理財模組').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith(SystemModuleCode.FINANCE, {
      errorMessage: '讀取導覽失敗，請稍後再試',
    })
    expect(mocks.info).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('查詢期間該卡片顯示載入狀態，其他卡片不受影響，結束後恢復', async () => {
    let resolveLoad: (value: never[]) => void = () => undefined
    mocks.loadGuideNotes.mockReturnValue(
      new Promise<never[]>((resolve) => {
        resolveLoad = resolve
      }),
    )
    const { wrapper } = await mountOverview()
    const card = cardLink(wrapper, '飲食紀錄模組')

    await card.trigger('click')

    expect(card.attributes('aria-busy')).toBe('true')
    expect(card.text()).toContain('查詢導覽中…')
    expect(cardLink(wrapper, '食物資料庫模組').attributes('aria-busy')).toBe('false')

    resolveLoad([])
    await flushPromises()
    expect(card.attributes('aria-busy')).toBe('false')
    expect(card.text()).toContain('前往指南 →')
  })

  it('非模組主題「安裝成 App」依主題查導覽文章，有文章就跳轉', async () => {
    mocks.loadGuideNotes.mockResolvedValue([createPublicNoteRead({ id: 90 })])
    const { wrapper, router } = await mountOverview()

    await cardLink(wrapper, '安裝成 App').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith('APP_INSTALL', expect.anything())
    expect(router.currentRoute.value.fullPath).toBe('/articles/90')
  })
})

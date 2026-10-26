import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ref } from 'vue'

import { createPublicNoteRead } from '@/features/note/test/fixtures'
import type { NotePublicRead } from '@/features/note/types'
import GuideLink from './GuideLink.vue'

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

const mountLink = async (fallback: { name: string } | null) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: stubPage },
      { path: '/guide', name: 'Guide', component: stubPage },
      { path: '/articles/:id', name: 'PublicNoteDetail', component: stubPage },
    ],
  })
  await router.push('/')
  const wrapper = mount(GuideLink, {
    props: { type: 'OVERVIEW', fallback },
    slots: { default: '使用指南' },
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

describe('GuideLink', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('沒有備援時 href 退回總指南，並顯示 slot 文字', async () => {
    const { wrapper } = await mountLink(null)

    expect(wrapper.get('a').attributes('href')).toBe('/guide')
    expect(wrapper.text()).toContain('使用指南')
  })

  it('點擊時先查導覽文章，有文章就跳第一篇', async () => {
    mocks.loadGuideNotes.mockResolvedValue([createPublicNoteRead({ id: 41 })])
    const { wrapper, router } = await mountLink({ name: 'Guide' })

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith('OVERVIEW', expect.anything())
    expect(router.currentRoute.value.fullPath).toBe('/articles/41')
  })

  it('沒有導覽文章時退回寫死的指南頁', async () => {
    mocks.loadGuideNotes.mockResolvedValue([])
    const { wrapper, router } = await mountLink({ name: 'Guide' })

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/guide')
  })

  it('讀取失敗（回 null）時同樣退回寫死的指南頁', async () => {
    mocks.loadGuideNotes.mockResolvedValue(null)
    const { wrapper, router } = await mountLink({ name: 'Guide' })

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/guide')
  })

  it('帶修飾鍵點擊時不攔截，交給瀏覽器開新分頁', async () => {
    const { wrapper } = await mountLink({ name: 'Guide' })

    await wrapper.get('a').trigger('click', { ctrlKey: true })

    expect(mocks.loadGuideNotes).not.toHaveBeenCalled()
  })
})

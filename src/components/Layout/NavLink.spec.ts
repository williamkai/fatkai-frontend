import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ref } from 'vue'

import { createPublicNoteRead } from '@/features/note/test/fixtures'
import type { NotePublicRead } from '@/features/note/types'
import GuideLink from '@/features/home/components/GuideLink.vue'
import NavLink from './NavLink.vue'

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

const mountNavLink = async (props: { to: string; guideType?: 'OVERVIEW' }, onClick = vi.fn()) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'Home', component: stubPage },
      { path: '/guide', name: 'Guide', component: stubPage },
      { path: '/about', name: 'About', component: stubPage },
      { path: '/articles/:id', name: 'PublicNoteDetail', component: stubPage },
    ],
  })
  await router.push('/')
  const wrapper = mount(NavLink, {
    props,
    attrs: { class: 'nav-item', onClick },
    slots: { default: '文字' },
    global: { plugins: [router], components: { GuideLink } },
  })
  return { wrapper, router, onClick }
}

describe('NavLink', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('沒有 guideType 時是一般連結，不查導覽文章', async () => {
    const { wrapper, onClick } = await mountNavLink({ to: '/about' })

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(wrapper.get('a').attributes('href')).toBe('/about')
    expect(wrapper.get('a').classes()).toContain('nav-item')
    expect(mocks.loadGuideNotes).not.toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('有 guideType 時先查導覽文章，有文章就跳第一篇，且外層的 class 與 click 仍生效', async () => {
    mocks.loadGuideNotes.mockResolvedValue([createPublicNoteRead({ id: 51 })])
    const { wrapper, router, onClick } = await mountNavLink({ to: '/guide', guideType: 'OVERVIEW' })

    expect(wrapper.get('a').classes()).toContain('nav-item')
    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(mocks.loadGuideNotes).toHaveBeenCalledWith('OVERVIEW', expect.anything())
    expect(router.currentRoute.value.fullPath).toBe('/articles/51')
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('有 guideType 但沒有導覽文章時退回寫死頁面', async () => {
    mocks.loadGuideNotes.mockResolvedValue([])
    const { wrapper, router } = await mountNavLink({ to: '/guide', guideType: 'OVERVIEW' })

    await wrapper.get('a').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/guide')
  })
})

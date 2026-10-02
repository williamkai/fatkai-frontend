import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createPublicNoteRead } from '@/features/note/test/fixtures'
import type { NotePublicRead } from '@/features/note/types'

import type { DataInsight } from '../data/insightTours'
import HomeInsightTourDialog from './HomeInsightTourDialog.vue'

const guideMocks = vi.hoisted(() => ({
  loadGuideNotes: vi.fn(),
}))
const guideNotes = ref<NotePublicRead[]>([])
const isGuideLoading = ref(false)

vi.mock('@/features/note/composables/usePublicGuideNotes', () => ({
  usePublicGuideNotes: () => ({
    guideNotes,
    isLoading: isGuideLoading,
    loadGuideNotes: guideMocks.loadGuideNotes,
  }),
}))

const DialogStub = defineComponent({
  props: { modelValue: { type: Boolean, required: true } },
  setup(props, { slots }) {
    return () => (props.modelValue ? h('section', slots.default?.()) : null)
  },
})

const ImageStub = defineComponent({
  name: 'ElImage',
  emits: ['show', 'close'],
  setup() {
    return () => h('img')
  },
})

const insight = (guideRoute?: { name: string }): DataInsight => ({
  key: 'demo',
  title: '示範',
  question: '?',
  icon: '/icon.png',
  steps: [
    { image: '/a.webp', title: '第一步', description: 'A' },
    { title: '第二步', description: 'B' },
  ],
  guideRoute,
})

const mountDialog = (data: DataInsight) =>
  mount(HomeInsightTourDialog, {
    props: { visible: true, insight: data },
    global: {
      stubs: {
        ElDialog: DialogStub,
        ElImage: ImageStub,
        ElIcon: true,
        RouterLink: RouterLinkStub,
      },
    },
  })

const clickNext = async (wrapper: ReturnType<typeof mountDialog>): Promise<void> => {
  await wrapper.get('button[aria-label="下一步"]').trigger('click')
}

describe('HomeInsightTourDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    guideNotes.value = []
    isGuideLoading.value = false
  })

  it('從第一步開始，下一步切換內容，沒有截圖時顯示佔位', async () => {
    const wrapper = mountDialog(insight())

    expect(wrapper.text()).toContain('第一步')
    expect(wrapper.text()).toContain('1 / 2')
    // 第一步：桌機側邊箭頭不渲染，手機按鈕以 invisible 保留版位
    const prevButtons = wrapper.findAll('button[aria-label="上一步"]')
    expect(prevButtons).toHaveLength(1)
    expect(prevButtons[0]?.classes()).toContain('invisible')

    await clickNext(wrapper)

    expect(wrapper.text()).toContain('第二步')
    expect(wrapper.text()).toContain('截圖準備中')
  })

  it('鍵盤左右鍵可切換步驟', async () => {
    const wrapper = mountDialog(insight())

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('2 / 2')

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('1 / 2')
    wrapper.unmount()
  })

  it('截圖預覽開啟時暫停鍵盤換步，關閉預覽後恢復', async () => {
    const wrapper = mountDialog(insight())
    const image = wrapper.getComponent({ name: 'ElImage' })

    image.vm.$emit('show')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('1 / 2')

    image.vm.$emit('close')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('2 / 2')
    wrapper.unmount()
  })

  it('最後一步有 guideRoute 時顯示完整指南連結，點擊後關閉彈窗', async () => {
    const wrapper = mountDialog(insight({ name: 'guide-diet' }))
    await clickNext(wrapper)

    const link = wrapper.getComponent(RouterLinkStub)
    expect(link.props('to')).toEqual({ name: 'guide-diet' })
    await link.trigger('click')
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('最後一步沒有 guideRoute 時顯示撰寫中', async () => {
    const wrapper = mountDialog(insight())
    await clickNext(wrapper)

    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(wrapper.text()).toContain('完整指南撰寫中')
  })

  it('開啟彈窗時依 guideType 載入導覽文章，沒有 guideType 則不載入', async () => {
    const wrapper = mount(HomeInsightTourDialog, {
      props: { visible: false, insight: { ...insight(), guideType: 'WEIGHT_ENERGY_ANALYSIS' } },
      global: { stubs: { ElDialog: DialogStub, ElImage: ImageStub, ElIcon: true } },
    })
    expect(guideMocks.loadGuideNotes).not.toHaveBeenCalled()

    await wrapper.setProps({ visible: true })
    expect(guideMocks.loadGuideNotes).toHaveBeenCalledWith('WEIGHT_ENERGY_ANALYSIS', {
      errorMessage: null,
    })

    await wrapper.setProps({ visible: false, insight: insight() })
    await wrapper.setProps({ visible: true })
    expect(guideMocks.loadGuideNotes).toHaveBeenCalledTimes(1)
  })

  it('最後一步有導覽文章時轉跳第一篇文章，優先於 guideRoute', async () => {
    guideNotes.value = [createPublicNoteRead({ id: 31 }), createPublicNoteRead({ id: 32 })]
    const wrapper = mountDialog(insight({ name: 'guide-diet' }))
    await clickNext(wrapper)

    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'PublicNoteDetail',
      params: { id: 31 },
    })
  })

  it('沒有 guideRoute 但有導覽文章時仍顯示完整指南連結', async () => {
    guideNotes.value = [createPublicNoteRead({ id: 31 })]
    const wrapper = mountDialog(insight())
    await clickNext(wrapper)

    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
      name: 'PublicNoteDetail',
      params: { id: 31 },
    })
  })

  it('導覽文章讀取中，最後一步顯示讀取提示而不是連結，避免誤跳到備援頁', async () => {
    isGuideLoading.value = true
    const wrapper = mountDialog(insight({ name: 'guide-diet' }))
    await clickNext(wrapper)

    expect(wrapper.text()).toContain('讀取指南中…')
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
  })
})

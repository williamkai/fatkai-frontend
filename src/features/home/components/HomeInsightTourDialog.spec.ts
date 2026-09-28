import { mount, RouterLinkStub } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import type { DataInsight } from '../data/insightTours'
import HomeInsightTourDialog from './HomeInsightTourDialog.vue'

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
})

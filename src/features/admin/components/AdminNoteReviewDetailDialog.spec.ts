import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createAdminNoteReviewDetail } from '../test/fixtures'
import { ElButtonStub } from '../test/componentStubs'
import AdminNoteReviewDetailDialog from './AdminNoteReviewDetailDialog.vue'

const ElDialogStub = defineComponent({
  name: 'ElDialog',
  props: ['modelValue', 'title'],
  setup(props, { slots }) {
    return () =>
      props.modelValue
        ? h('div', [h('h2', props.title), slots.default?.(), slots.footer?.()])
        : null
  },
})

const VditorPreviewStub = defineComponent({
  name: 'VditorPreview',
  props: ['content'],
  setup(props) {
    return () => h('div', { 'data-test': 'preview' }, props.content as string)
  },
})

function mountDialog(props: Record<string, unknown> = {}): ReturnType<typeof mount> {
  return mount(AdminNoteReviewDetailDialog, {
    props: {
      modelValue: true,
      detail: createAdminNoteReviewDetail({
        content: '# 完整內容',
        images: [{ url: 'https://cdn.example/a.png', filename: 'a.png', file_type: 'image/png' }],
      }),
      isReviewing: false,
      ...props,
    },
    global: {
      stubs: { ElDialog: ElDialogStub, ElButton: ElButtonStub, VditorPreview: VditorPreviewStub },
    },
  })
}

describe('AdminNoteReviewDetailDialog', () => {
  it('顯示標題、申請者、Markdown 全文與附件圖片', () => {
    const wrapper = mountDialog()

    expect(wrapper.text()).toContain('申請公開的筆記')
    expect(wrapper.text()).toContain('申請者暱稱')
    expect(wrapper.get('[data-test="preview"]').text()).toBe('# 完整內容')
    expect(wrapper.get('img').attributes('src')).toBe('https://cdn.example/a.png')
  })

  it('沒有附件時不顯示附件區塊', () => {
    const wrapper = mountDialog({ detail: createAdminNoteReviewDetail({ images: [] }) })

    expect(wrapper.text()).not.toContain('附件圖片')
  })

  it('核准與駁回 emit 筆記 id；關閉 emit update:modelValue false', async () => {
    const wrapper = mountDialog()
    const buttons = wrapper.findAll('button')
    const byText = (text: string) => buttons.find((b) => b.text() === text)

    await byText('核准公開')?.trigger('click')
    await byText('駁回')?.trigger('click')
    await byText('關閉')?.trigger('click')

    expect(wrapper.emitted('approve')?.[0]).toEqual([1])
    expect(wrapper.emitted('reject')?.[0]).toEqual([1])
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })
})

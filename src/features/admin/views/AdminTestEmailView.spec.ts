import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElInputStub, SlotStub } from '../test/componentStubs'
import type { TestEmailResult } from '../types'
import AdminTestEmailView from './AdminTestEmailView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn(),
  sendTestEmail: vi.fn(),
}))

vi.mock('../composables/useAdminTestEmail', () => ({
  useAdminTestEmail: () => mocks.createState(),
}))

function createResult(overrides?: Partial<TestEmailResult>): TestEmailResult {
  return {
    to_email: 'admin@example.com',
    from_email: 'noreply@example.com',
    provider_message_id: 'msg_1',
    sent_at: '2026-09-02T00:00:00Z',
    ...overrides,
  }
}

function setState(options?: { isSending?: boolean; lastResult?: TestEmailResult | null }): void {
  mocks.createState.mockReturnValue({
    isSending: ref(options?.isSending ?? false),
    lastResult: ref(options?.lastResult ?? null),
    sendTestEmail: mocks.sendTestEmail,
  })
}

const ElFormStub = defineComponent({
  name: 'ElForm',
  emits: ['submit'],
  setup(_, { emit, slots }) {
    return () => h('form', { onSubmit: (event: Event) => emit('submit', event) }, slots.default?.())
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(AdminTestEmailView, {
    global: {
      stubs: {
        BaseCard: SlotStub,
        BasePageHeader: true,
        ElButton: ElButtonStub,
        ElForm: ElFormStub,
        ElFormItem: SlotStub,
        ElInput: ElInputStub,
      },
    },
  })
}

describe('AdminTestEmailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('點擊寄送按鈕時，把輸入框內容轉送給 composable', async () => {
    setState()
    const wrapper = mountView()

    await wrapper.get('input').setValue('admin@example.com')
    await wrapper.get('button').trigger('click')

    expect(mocks.sendTestEmail).toHaveBeenCalledWith('admin@example.com')
  })

  it('寄送中時輸入框停用、按鈕顯示寄送中文案', () => {
    setState({ isSending: true })
    const wrapper = mountView()

    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('寄送中...')
  })

  it('有 lastResult 時顯示寄送結果面板', () => {
    setState({ lastResult: createResult() })
    const wrapper = mountView()

    expect(wrapper.text()).toContain('已成功寄出')
    expect(wrapper.text()).toContain('admin@example.com')
    expect(wrapper.text()).toContain('noreply@example.com')
    expect(wrapper.text()).toContain('msg_1')
  })

  it('尚未寄送時不顯示結果面板', () => {
    setState()
    const wrapper = mountView()

    expect(wrapper.text()).not.toContain('已成功寄出')
  })
})

import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ElButtonStub, ElInputStub, ElRadioGroupStub, ElRadioStub } from '../test/componentStubs'
import { createGuestLocationOption, createGuestViewData, createLocation } from '../test/fixtures'
import type { GuestViewData, Location, TimeSlot } from '../types'
import type { UseDateInviteGuestViewReturn } from '../composables/useDateInviteGuestView'
import DateInviteGuestView from './DateInviteGuestView.vue'

const mocks = vi.hoisted(() => ({
  consumeGuestToken: vi.fn(() => 'test-token'),
  error: vi.fn(),
  useDateInviteGuestView: vi.fn(),
}))

vi.mock('../composables/useDateInviteGuestView', () => ({
  useDateInviteGuestView: mocks.useDateInviteGuestView,
}))

vi.mock('../utils/guestToken', () => ({
  consumeGuestToken: mocks.consumeGuestToken,
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error },
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: { title: String, description: String, actionLabel: String },
  emits: ['action'],
  setup(props, { emit }) {
    return () =>
      h('div', { 'data-test': 'empty' }, [
        props.title,
        props.description,
        props.actionLabel
          ? h('button', { 'data-test': 'empty-action', onClick: () => emit('action') })
          : null,
      ])
  },
})

const CuteResponseSummaryStub = defineComponent({
  name: 'CuteResponseSummary',
  props: { location: { type: Object, default: null }, timeSlots: Array, isSubmitting: Boolean },
  emits: ['restart', 'edit', 'decline'],
  setup(_, { emit }) {
    return () =>
      h('div', { 'data-test': 'cute-summary' }, [
        h('button', { 'data-test': 'cute-restart', onClick: () => emit('restart') }, 'restart'),
        h('button', { 'data-test': 'cute-edit', onClick: () => emit('edit') }, 'edit'),
        h('button', { 'data-test': 'cute-decline', onClick: () => emit('decline') }, 'decline'),
      ])
  },
})

const CuteStepCardStub = defineComponent({
  name: 'CuteStepCard',
  props: ['step', 'stepIndex', 'totalSteps'],
  setup(props: { step: { text?: string } }, { slots }) {
    return () => h('div', { 'data-test': 'cute-step-card' }, [props.step.text, slots.default?.()])
  },
})

const GuestLocationOptionStub = defineComponent({
  name: 'GuestLocationOption',
  props: ['option'],
  setup(props: { option: { location: Location } }) {
    return () => h('span', props.option.location.name)
  },
})

const FinalizedLocationSummaryStub = defineComponent({
  name: 'FinalizedLocationSummary',
  props: { location: { type: Object as () => Location | null, default: null } },
  setup(props) {
    return () => h('span', { 'data-test': 'finalized-location' }, props.location?.name ?? '')
  },
})

const TimeSlotPickerStub = defineComponent({
  name: 'TimeSlotPicker',
  props: ['modelValue', 'availableStartAt', 'availableEndAt'],
  emits: ['update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'time-slot-picker',
          onClick: () =>
            emit('update:modelValue', [{ date: '2026-10-10', period: 'evening' }] as TimeSlot[]),
        },
        'pick',
      )
  },
})

const stubs = {
  BaseCard: BaseCardStub,
  BaseEmptyState: BaseEmptyStateStub,
  BaseLoading: true,
  BasePageHeader: true,
  CuteResponseSummary: CuteResponseSummaryStub,
  CuteStepCard: CuteStepCardStub,
  ElButton: ElButtonStub,
  ElInput: ElInputStub,
  ElRadio: ElRadioStub,
  ElRadioGroup: ElRadioGroupStub,
  FinalizedLocationSummary: FinalizedLocationSummaryStub,
  GuestLocationOption: GuestLocationOptionStub,
  TimeSlotPicker: TimeSlotPickerStub,
}

function createState(
  overrides: Partial<UseDateInviteGuestViewReturn> = {},
): UseDateInviteGuestViewReturn {
  return {
    viewData: ref<GuestViewData | null>(null),
    isLoading: ref(false),
    isSubmitting: ref(false),
    notFound: ref(false),
    loadFailed: ref(false),
    fetchView: vi.fn(async (): Promise<void> => undefined),
    submitResponse: vi.fn(async (): Promise<boolean> => true),
    submitRsvp: vi.fn(async (): Promise<boolean> => true),
    ...overrides,
  }
}

function mountView(state: UseDateInviteGuestViewReturn): VueWrapper {
  mocks.useDateInviteGuestView.mockReturnValue(state)
  return mount(DateInviteGuestView, { global: { stubs } })
}

describe('DateInviteGuestView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('notFound 時顯示邀請連結無效的空狀態', () => {
    const state = createState({ notFound: ref(true) })
    const wrapper = mountView(state)

    expect(wrapper.get('[data-test="empty"]').text()).toContain('邀請連結無效')
  })

  it('L-030：連結有效但載入失敗時顯示錯誤狀態並可重試，不是空白頁', async () => {
    const state = createState({ loadFailed: ref(true) })
    const wrapper = mountView(state)

    expect(wrapper.get('[data-test="empty"]').text()).toContain('載入失敗')
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    expect(state.fetchView).toHaveBeenCalledTimes(1)
  })

  it('view 為 expired 時顯示邀請已過期的空狀態', () => {
    const state = createState()
    state.viewData.value = createGuestViewData({ view: 'expired' })
    const wrapper = mountView(state)

    expect(wrapper.get('[data-test="empty"]').text()).toContain('邀請已過期')
  })

  it('view 為 trip_recap 時唯讀顯示行程紀錄，沒有任何按鈕', () => {
    const state = createState()
    state.viewData.value = createGuestViewData({
      view: 'trip_recap',
      finalized_date: '2026-10-11',
      finalized_period: 'evening',
      finalized_location: createLocation({ name: '海邊' }),
    })
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('行程紀錄')
    expect(wrapper.text()).toContain('2026-10-11')
    expect(wrapper.text()).toContain('晚上')
    expect(wrapper.get('[data-test="finalized-location"]').text()).toBe('海邊')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  describe('view 為 finalized_rsvp', () => {
    function finalizedRsvpState(): UseDateInviteGuestViewReturn {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'finalized_rsvp',
        finalized_date: '2026-10-11',
        finalized_period: 'morning',
        finalized_location: createLocation({ name: '山上' }),
      })
      return state
    }

    it('顯示定案資訊，點「我要去」送出 attending:true', async () => {
      const state = finalizedRsvpState()
      const wrapper = mountView(state)

      expect(wrapper.text()).toContain('已經定案囉！')
      const goButton = wrapper.findAll('button').find((b) => b.text() === '我要去')
      await goButton?.trigger('click')

      expect(state.submitRsvp).toHaveBeenCalledWith({ attending: true })
    })

    it('點「不去了」送出 attending:false', async () => {
      const state = finalizedRsvpState()
      const wrapper = mountView(state)

      const declineButton = wrapper.findAll('button').find((b) => b.text() === '不去了')
      await declineButton?.trigger('click')

      expect(state.submitRsvp).toHaveBeenCalledWith({ attending: false })
    })
  })

  it('view 為 finalized_confirmed 時點取消按鈕送出 attending:false', async () => {
    const state = createState()
    state.viewData.value = createGuestViewData({
      view: 'finalized_confirmed',
      finalized_date: '2026-10-11',
      finalized_period: 'evening',
    })
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('到時候見啦！')
    await wrapper.get('button').trigger('click')

    expect(state.submitRsvp).toHaveBeenCalledWith({ attending: false })
  })

  it('view 為 withdrawn 且已定案時點「我要去」送出 attending:true', async () => {
    const state = createState()
    state.viewData.value = createGuestViewData({
      view: 'withdrawn',
      finalized_date: '2026-10-11',
      finalized_period: 'evening',
    })
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('你已表示不參加')
    await wrapper.get('button').trigger('click')

    expect(state.submitRsvp).toHaveBeenCalledWith({ attending: true })
  })

  describe('一般表單（normal 風格）', () => {
    it('未選地點或時段就送出時顯示錯誤提示，不呼叫 submitResponse', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({ view: 'form' })
      const wrapper = mountView(state)

      const submitButton = wrapper.findAll('button').find((b) => b.text() === '送出')
      await submitButton?.trigger('click')

      expect(mocks.error).toHaveBeenCalledWith('請選擇地點與至少一個時段')
      expect(state.submitResponse).not.toHaveBeenCalled()
    })

    it('選好地點與時段後送出，帶上完整 payload', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        locations: [createGuestLocationOption({ id: 3, location: createLocation({ id: 9 }) })],
      })
      const wrapper = mountView(state)

      await wrapper.get('[data-test="radio-option"]').trigger('click')
      await wrapper.get('[data-test="time-slot-picker"]').trigger('click')
      const submitButton = wrapper.findAll('button').find((b) => b.text() === '送出')
      await submitButton?.trigger('click')

      expect(state.submitResponse).toHaveBeenCalledWith({
        attending: true,
        selected_location_id: 3,
        selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
        message: null,
      })
    })

    it('點「這次不方便」送出 attending:false', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({ view: 'form' })
      const wrapper = mountView(state)

      const declineButton = wrapper.findAll('button').find((b) => b.text() === '這次不方便')
      await declineButton?.trigger('click')

      expect(state.submitResponse).toHaveBeenCalledWith({ attending: false, message: null })
    })

    it('view 為 withdrawn 且未定案時走一般表單並顯示改變心意提示', () => {
      const state = createState()
      state.viewData.value = createGuestViewData({ view: 'withdrawn' })
      const wrapper = mountView(state)

      expect(wrapper.text()).toContain('你之前已表示不方便，改變心意的話可以重新填寫：')
      expect(wrapper.findAll('button').some((b) => b.text() === '送出')).toBe(true)
    })

    it('style 為 cute 但 style_extra 解析失敗時退回一般表單', () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        style: 'cute',
        style_extra: { steps: 'not-an-array' },
      })
      const wrapper = mountView(state)

      expect(wrapper.find('[data-test="cute-step-card"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="cute-summary"]').exists()).toBe(false)
      expect(wrapper.findAll('button').some((b) => b.text() === '送出')).toBe(true)
    })
  })

  describe('cute 風格對話式流程', () => {
    function cuteStyleExtra(): NonNullable<GuestViewData['style_extra']> {
      return {
        steps: [
          { step: 0, action: 'message', text: '哈囉' },
          { step: 1, action: 'select_location', text: '選地點' },
          { step: 2, action: 'select_time', text: '選時段' },
          { step: 3, action: 'end', text: '謝謝你！' },
          {
            step: -1,
            action: 'message',
            text: '不要走',
            decline_label: '狠心拒絕',
            accept_label: '再看看',
          },
          { step: -2, action: 'message', text: '真的嗎', is_final_decline: true },
        ],
      }
    }

    it('已填寫過（selected_location_id 有值）時初始顯示總覽', () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        style: 'cute',
        style_extra: cuteStyleExtra(),
        selected_location_id: 1,
        selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
      })
      const wrapper = mountView(state)

      expect(wrapper.find('[data-test="cute-summary"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="cute-step-card"]').exists()).toBe(false)
    })

    it('總覽點「decline」會呼叫 submitResponse({attending:false})', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        style: 'cute',
        style_extra: cuteStyleExtra(),
        selected_location_id: 1,
      })
      const wrapper = mountView(state)

      await wrapper.get('[data-test="cute-decline"]').trigger('click')

      expect(state.submitResponse).toHaveBeenCalledWith({ attending: false, message: null })
    })

    it('總覽點「restart」回到 wizard 模式的第 0 步', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        style: 'cute',
        style_extra: cuteStyleExtra(),
        selected_location_id: 1,
      })
      const wrapper = mountView(state)

      await wrapper.get('[data-test="cute-restart"]').trigger('click')

      expect(wrapper.find('[data-test="cute-summary"]').exists()).toBe(false)
      expect(wrapper.get('[data-test="cute-step-card"]').text()).toContain('哈囉')
    })

    it('總覽點「edit」進入快速編輯，取消時回到總覽，儲存時送出目前選擇', async () => {
      const state = createState()
      state.viewData.value = createGuestViewData({
        view: 'form',
        style: 'cute',
        style_extra: cuteStyleExtra(),
        locations: [createGuestLocationOption({ id: 1 })],
        selected_location_id: 1,
        selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
      })
      const wrapper = mountView(state)

      await wrapper.get('[data-test="cute-edit"]').trigger('click')
      expect(wrapper.find('[data-test="cute-summary"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="time-slot-picker"]').exists()).toBe(true)

      const cancelButton = wrapper.findAll('button').find((b) => b.text() === '取消')
      await cancelButton?.trigger('click')
      expect(wrapper.find('[data-test="cute-summary"]').exists()).toBe(true)

      await wrapper.get('[data-test="cute-edit"]').trigger('click')
      const saveButton = wrapper.findAll('button').find((b) => b.text().trim() === '儲存')
      await saveButton?.trigger('click')

      expect(state.submitResponse).toHaveBeenCalledWith({
        attending: true,
        selected_location_id: 1,
        selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
        message: null,
      })
    })

    describe('wizard 模式（尚未填寫過）', () => {
      function wizardState(): UseDateInviteGuestViewReturn {
        const state = createState()
        state.viewData.value = createGuestViewData({
          view: 'form',
          style: 'cute',
          style_extra: cuteStyleExtra(),
          locations: [createGuestLocationOption({ id: 1 })],
          selected_location_id: null,
          selected_time_slots: [],
        })
        return state
      }

      it('依序完成主流程步驟並送出', async () => {
        const state = wizardState()
        const wrapper = mountView(state)

        expect(wrapper.get('[data-test="cute-step-card"]').text()).toContain('哈囉')
        const nextButton = (): ReturnType<typeof wrapper.findAll>[number] | undefined =>
          wrapper.findAll('button').find((b) => b.text() === '下一步')

        await nextButton()?.trigger('click')
        expect(wrapper.text()).toContain('選地點')
        expect(nextButton()?.attributes('disabled')).toBeDefined()

        await wrapper.get('[data-test="radio-option"]').trigger('click')
        expect(nextButton()?.attributes('disabled')).toBeUndefined()
        await nextButton()?.trigger('click')

        expect(wrapper.text()).toContain('選時段')
        expect(nextButton()?.attributes('disabled')).toBeDefined()
        await wrapper.get('[data-test="time-slot-picker"]').trigger('click')
        expect(nextButton()?.attributes('disabled')).toBeUndefined()
        await nextButton()?.trigger('click')

        const sendButton = wrapper.findAll('button').find((b) => b.text() === '送出')
        expect(sendButton).toBeTruthy()
        await sendButton?.trigger('click')

        expect(state.submitResponse).toHaveBeenCalledWith({
          attending: true,
          selected_location_id: 1,
          selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
          message: null,
        })
      })

      it('select_location 步驟設定 note_prompt 時顯示補充問題，填寫內容會隨 message 送出', async () => {
        const state = createState()
        state.viewData.value = createGuestViewData({
          view: 'form',
          style: 'cute',
          style_extra: {
            steps: [
              { step: 0, action: 'message', text: '哈囉' },
              {
                step: 1,
                action: 'select_location',
                text: '選地點',
                note_prompt: '有沒有更想去的地方？',
              },
              { step: 2, action: 'select_time', text: '選時段' },
              { step: 3, action: 'end', text: '謝謝你！' },
            ],
          },
          locations: [createGuestLocationOption({ id: 1 })],
          selected_location_id: null,
          selected_time_slots: [],
        })
        const wrapper = mountView(state)

        const nextButton = (): ReturnType<typeof wrapper.findAll>[number] | undefined =>
          wrapper.findAll('button').find((b) => b.text() === '下一步')
        await nextButton()?.trigger('click')

        expect(wrapper.text()).toContain('有沒有更想去的地方？')
        await wrapper.get('[data-test="radio-option"]').trigger('click')
        await wrapper.get('input').setValue('想去海邊')
        await nextButton()?.trigger('click')

        await wrapper.get('[data-test="time-slot-picker"]').trigger('click')
        await nextButton()?.trigger('click')

        const sendButton = wrapper.findAll('button').find((b) => b.text() === '送出')
        await sendButton?.trigger('click')

        expect(state.submitResponse).toHaveBeenCalledWith({
          attending: true,
          selected_location_id: 1,
          selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
          message: '想去海邊',
        })
      })

      it('第一步按「上一步」不會出現，按「忍痛拒絕」進入挽留分支，答應後回到第 1 步', async () => {
        const state = wizardState()
        const wrapper = mountView(state)

        expect(wrapper.findAll('button').some((b) => b.text() === '上一步')).toBe(false)

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '忍痛拒絕')
          ?.trigger('click')

        expect(wrapper.text()).toContain('不要走')
        expect(state.submitResponse).not.toHaveBeenCalled()

        const acceptButton = wrapper.findAll('button').find((b) => b.text() === '再看看')
        await acceptButton?.trigger('click')

        expect(wrapper.text()).toContain('選地點')
      })

      it('挽留分支一路拒絕到最後一步（is_final_decline）才真的送出拒絕', async () => {
        const state = wizardState()
        const wrapper = mountView(state)

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '忍痛拒絕')
          ?.trigger('click')
        await wrapper
          .findAll('button')
          .find((b) => b.text() === '狠心拒絕')
          ?.trigger('click')

        expect(wrapper.text()).toContain('真的嗎')
        expect(state.submitResponse).not.toHaveBeenCalled()

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '忍痛拒絕')
          ?.trigger('click')

        expect(state.submitResponse).toHaveBeenCalledWith({ attending: false, message: null })
      })

      it('走到第 2 步後可以按「上一步」回到第 1 步', async () => {
        const state = wizardState()
        const wrapper = mountView(state)

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '下一步')
          ?.trigger('click')
        expect(wrapper.text()).toContain('選地點')

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '上一步')
          ?.trigger('click')

        expect(wrapper.get('[data-test="cute-step-card"]').text()).toContain('哈囉')
      })

      it('沒有設定挽留分支時按「忍痛拒絕」直接送出拒絕', async () => {
        const state = createState()
        state.viewData.value = createGuestViewData({
          view: 'form',
          style: 'cute',
          style_extra: {
            steps: [
              { step: 0, action: 'message', text: '哈囉' },
              { step: 1, action: 'end', text: '謝謝' },
            ],
          },
          selected_location_id: null,
        })
        const wrapper = mountView(state)

        await wrapper
          .findAll('button')
          .find((b) => b.text() === '忍痛拒絕')
          ?.trigger('click')

        expect(state.submitResponse).toHaveBeenCalledWith({ attending: false, message: null })
      })
    })
  })
})

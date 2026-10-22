import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Guest, Invite, InviteLocationRead, UpdateInviteData } from '../types'
import { ElRadioButtonStub, ElRadioGroupStub } from '../test/componentStubs'
import { createLocation } from '../test/fixtures'
import DateInviteDetailView from './DateInviteDetailView.vue'

const mocks = vi.hoisted(() => ({
  addGuest: vi.fn(),
  addInviteLocation: vi.fn(),
  error: vi.fn(),
  finalizeInvite: vi.fn(),
  submitFinalize: vi.fn(),
  copyGuestLink: vi.fn(),
  prompt: vi.fn(),
  push: vi.fn(),
  removeGuest: vi.fn(),
  removeInviteLocation: vi.fn(),
  success: vi.fn(),
  updateInvite: vi.fn(),
  updateInviteLocations: vi.fn(),
  useDateInviteDetail: vi.fn(),
  useDateInviteEditor: vi.fn(),
  writeText: vi.fn(),
}))

vi.mock('../composables/useDateInviteDetail', () => ({
  useDateInviteDetail: mocks.useDateInviteDetail,
}))

vi.mock('../composables/useDateInviteEditor', () => ({
  useDateInviteEditor: mocks.useDateInviteEditor,
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '7' } }),
  useRouter: () => ({ push: mocks.push }),
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success },
  ElMessageBox: { prompt: mocks.prompt },
}))

Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: { writeText: mocks.writeText },
})

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const ElButtonStub = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('button', attrs, slots.default?.())
  },
})

const ElDatePickerStub = defineComponent({
  name: 'ElDatePicker',
  props: {
    disabledDate: { type: Function, default: undefined },
    modelValue: { type: String, default: undefined },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-test': 'finalize-date-picker',
        onClick: () => emit('update:modelValue', '2026-10-11'),
      })
  },
})

const DateInviteEditDialogStub = defineComponent({
  props: {
    modelValue: { type: Boolean, required: true },
  },
  emits: ['update:modelValue', 'submit'],
  setup(props, { emit }) {
    const payload: UpdateInviteData = {
      title: '更新後約會',
      available_start_at: '2099-01-10T00:00:00.000Z',
      available_end_at: '2099-01-12T23:59:59.000Z',
    }
    return () =>
      props.modelValue
        ? h('button', { 'data-test': 'dialog-submit', onClick: () => emit('submit', payload) })
        : null
  },
})

/** 候選地點清單自己的編輯／拖曳／儲存邏輯已在 InviteLocationsCard.spec.ts 涵蓋，
 *  這裡只需驗證 DateInviteDetailView 有把正確的 props／onSave 接上去。 */
const InviteLocationsCardStub = defineComponent({
  props: {
    editable: { type: Boolean, default: false },
    isSaving: { type: Boolean, default: false },
    locations: { type: Array as () => InviteLocationRead[], default: () => [] },
    onSave: {
      type: Function as unknown as () => (data: unknown) => Promise<boolean>,
      required: true,
    },
    onAdd: {
      type: Function as unknown as () => (data: unknown) => Promise<boolean>,
      required: true,
    },
    onRemove: {
      type: Function as unknown as () => (id: number) => Promise<boolean>,
      required: true,
    },
  },
  setup(props) {
    return () =>
      h('div', [
        h('span', { 'data-test': 'locations-count' }, String(props.locations.length)),
        h('span', { 'data-test': 'locations-editable' }, String(props.editable)),
        h('button', {
          'data-test': 'trigger-save-locations',
          onClick: () => props.onSave({ order: [2, 1] }),
        }),
        h('button', {
          'data-test': 'trigger-add-location',
          onClick: () => props.onAdd({ location_id: 99, custom_message: null }),
        }),
        h('button', {
          'data-test': 'trigger-remove-location',
          onClick: () => props.onRemove(1),
        }),
      ])
  },
})

function createInvite(status: Invite['status'] = 'open', overrides: Partial<Invite> = {}): Invite {
  return {
    id: 7,
    title: '週末約會',
    status,
    available_start_at: '2026-10-10T00:00:00+08:00',
    available_end_at: '2026-10-12T23:59:59+08:00',
    expires_at: '2026-10-09T23:59:59+08:00',
    finalized_date: status === 'finalized' ? '2026-10-11' : null,
    finalized_period: status === 'finalized' ? 'evening' : null,
    style: 'normal',
    style_extra: null,
    locations: [],
    guests: [],
    created_at: '2026-09-18T00:00:00Z',
    updated_at: '2026-09-18T00:00:00Z',
    ...overrides,
  }
}

function createInviteLocation(overrides: Partial<InviteLocationRead> = {}): InviteLocationRead {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    is_finalized: false,
    sort_order: 0,
    ...overrides,
  }
}

function createGuest(overrides: Partial<Guest> = {}): Guest {
  return {
    id: 1,
    token: 'guest-token',
    guest_label: null,
    status: 'pending',
    created_at: '2026-09-18T00:00:00Z',
    response: null,
    ...overrides,
  }
}

const BaseEmptyStateStub = defineComponent({
  name: 'BaseEmptyState',
  props: { title: String, description: String, actionLabel: String },
  emits: ['action'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('p', props.title),
        props.actionLabel
          ? h('button', { onClick: () => emit('action') }, props.actionLabel)
          : null,
      ])
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(DateInviteDetailView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BaseEmptyState: BaseEmptyStateStub,
        BaseLoading: true,
        BasePageHeader: PassthroughStub,
        DateInviteEditDialog: DateInviteEditDialogStub,
        ElButton: ElButtonStub,
        ElDatePicker: ElDatePickerStub,
        ElForm: PassthroughStub,
        ElFormItem: PassthroughStub,
        ElIcon: true,
        ElRadioButton: ElRadioButtonStub,
        ElRadioGroup: ElRadioGroupStub,
        ElTag: PassthroughStub,
        GuestStatusTag: true,
        InviteLocationsCard: InviteLocationsCardStub,
        'i-ep-arrow-left': true,
        'i-ep-map-location': true,
      },
    },
  })
}

function useDetailState(invite: Invite): void {
  mocks.updateInvite.mockResolvedValue(true)
  mocks.updateInviteLocations.mockResolvedValue(true)
  mocks.useDateInviteDetail.mockReturnValue({
    addGuest: mocks.addGuest,
    addInviteLocation: mocks.addInviteLocation,
    finalizeInvite: mocks.finalizeInvite,
    submitFinalize: mocks.submitFinalize,
    copyGuestLink: mocks.copyGuestLink,
    invite: ref(invite),
    isLoading: ref(false),
    isSaving: ref(false),
    removeGuest: mocks.removeGuest,
    removeInviteLocation: mocks.removeInviteLocation,
    updateInvite: mocks.updateInvite,
    updateInviteLocations: mocks.updateInviteLocations,
  })
}

describe('DateInviteDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useDateInviteEditor.mockReturnValue({
      locationOptions: ref([]),
      isLoadingOptions: ref(false),
      isSaving: ref(false),
      fetchLocationOptions: vi.fn(async () => undefined),
      createInvite: vi.fn(),
    })
    useDetailState(createInvite())
  })

  it('L-024：載入失敗（invite 為 null）時顯示錯誤狀態，可重試並返回列表，不是空白頁', async () => {
    const fetchInvite = vi.fn()
    mocks.useDateInviteDetail.mockReturnValue({
      invite: ref(null),
      isLoading: ref(false),
      isSaving: ref(false),
      loadFailed: ref(true),
      fetchInvite,
    })
    const wrapper = mountView()

    expect(wrapper.text()).toContain('載入失敗')
    const buttons = wrapper.findAll('button')
    await buttons.find((b) => b.text() === '重新載入')?.trigger('click')
    expect(fetchInvite).toHaveBeenCalledTimes(1)
    await buttons.find((b) => b.text().includes('返回約會邀請列表'))?.trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteHome' })
  })

  it('沿用詳情資料開啟 Dialog，儲存時只呼叫 update，不切換路由', async () => {
    const wrapper = mountView()

    await wrapper.get('[data-test="edit-invite"]').trigger('click')
    await wrapper.get('[data-test="dialog-submit"]').trigger('click')

    expect(mocks.updateInvite).toHaveBeenCalledWith({
      title: '更新後約會',
      available_start_at: '2099-01-10T00:00:00.000Z',
      available_end_at: '2099-01-12T23:59:59.000Z',
    })
    expect(mocks.push).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="dialog-submit"]').exists()).toBe(false)
  })

  it('已定案邀請不顯示編輯入口', () => {
    useDetailState(createInvite('finalized'))
    const wrapper = mountView()

    expect(wrapper.find('[data-test="edit-invite"]').exists()).toBe(false)
  })

  it('點擊「返回約會邀請列表」導向邀請首頁', async () => {
    const wrapper = mountView()

    const backButton = wrapper.findAll('button').find((b) => b.text().includes('返回約會邀請列表'))
    await backButton?.trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({ name: 'DateInviteHome' })
  })

  it('已定案時顯示定案資訊列', () => {
    useDetailState(
      createInvite('finalized', {
        locations: [
          createInviteLocation({
            id: 3,
            is_finalized: true,
            location: createLocation({ name: '海邊' }),
          }),
        ],
      }),
    )
    const wrapper = mountView()

    expect(wrapper.text()).toContain('已定案：2026-10-11')
    expect(wrapper.text()).toContain('晚上')
    expect(wrapper.text()).toContain('海邊')
  })

  describe('候選地點清單（InviteLocationsCard 的內部行為見 InviteLocationsCard.spec.ts）', () => {
    it('把 invite.locations 與 status===open 的可編輯狀態傳給 InviteLocationsCard', () => {
      useDetailState(
        createInvite('open', {
          locations: [createInviteLocation({ id: 1 }), createInviteLocation({ id: 2 })],
        }),
      )
      const wrapper = mountView()

      expect(wrapper.get('[data-test="locations-count"]').text()).toBe('2')
      expect(wrapper.get('[data-test="locations-editable"]').text()).toBe('true')
    })

    it('已定案邀請傳給 InviteLocationsCard 的 editable 為 false', () => {
      useDetailState(
        createInvite('finalized', {
          locations: [createInviteLocation({ id: 1 })],
        }),
      )
      const wrapper = mountView()

      expect(wrapper.get('[data-test="locations-editable"]').text()).toBe('false')
    })

    it('InviteLocationsCard 呼叫 onSave 時轉呼叫 updateInviteLocations', async () => {
      useDetailState(createInvite('open', { locations: [createInviteLocation({ id: 1 })] }))
      const wrapper = mountView()

      await wrapper.get('[data-test="trigger-save-locations"]').trigger('click')

      expect(mocks.updateInviteLocations).toHaveBeenCalledWith({ order: [2, 1] })
    })

    it('InviteLocationsCard 呼叫 onAdd／onRemove 時轉呼叫 addInviteLocation／removeInviteLocation', async () => {
      useDetailState(createInvite('open', { locations: [createInviteLocation({ id: 1 })] }))
      const wrapper = mountView()

      await wrapper.get('[data-test="trigger-add-location"]').trigger('click')
      expect(mocks.addInviteLocation).toHaveBeenCalledWith({
        location_id: 99,
        custom_message: null,
      })

      await wrapper.get('[data-test="trigger-remove-location"]').trigger('click')
      expect(mocks.removeInviteLocation).toHaveBeenCalledWith(1)
    })
  })

  describe('受邀者名單', () => {
    it('沒有受邀者時顯示提示文字', () => {
      useDetailState(createInvite('open', { guests: [] }))
      const wrapper = mountView()

      expect(wrapper.text()).toContain('還沒有受邀者')
    })

    it('沒有備註時以「受邀者 #id」顯示，有回覆時顯示已選地點與時段', () => {
      useDetailState(
        createInvite('open', {
          locations: [createInviteLocation({ id: 5, location: createLocation({ name: '公園' }) })],
          guests: [
            createGuest({
              id: 12,
              guest_label: null,
              response: {
                selected_location_id: 5,
                selected_time_slots: [{ date: '2026-10-10', period: 'evening' }],
                submitted_at: '2026-09-20T00:00:00Z',
                message: null,
              },
            }),
          ],
        }),
      )
      const wrapper = mountView()

      expect(wrapper.text()).toContain('受邀者 #12')
      expect(wrapper.text()).toContain('選擇：公園')
      expect(wrapper.text()).toContain('2026-10-10 晚上；')
    })

    it('Q-004：定案後已回覆或已確認的受邀者不可移除（按鈕停用）；其餘狀態照常', () => {
      useDetailState(
        createInvite('finalized', {
          guests: [
            createGuest({ id: 1, status: 'responded' }),
            createGuest({ id: 2, status: 'confirmed' }),
            createGuest({ id: 3, status: 'pending' }),
            createGuest({ id: 4, status: 'withdrawn' }),
          ],
        }),
      )
      const wrapper = mountView()
      const removeButtons = wrapper.findAll('button').filter((b) => b.text() === '移除')

      expect(removeButtons.map((b) => b.attributes('disabled') !== undefined)).toEqual([
        true,
        true,
        false,
        false,
      ])
    })

    it('Q-004：收集回覆中（open）時所有受邀者都可移除', () => {
      useDetailState(
        createInvite('open', {
          guests: [
            createGuest({ id: 1, status: 'responded' }),
            createGuest({ id: 2, status: 'confirmed' }),
          ],
        }),
      )
      const wrapper = mountView()
      const removeButtons = wrapper.findAll('button').filter((b) => b.text() === '移除')

      expect(removeButtons.every((b) => b.attributes('disabled') === undefined)).toBe(true)
    })

    it('已回覆但沒有時段時顯示「未選時段」，找不到地點時顯示「未知地點」', () => {
      useDetailState(
        createInvite('open', {
          locations: [createInviteLocation({ id: 5 })],
          guests: [
            createGuest({
              response: {
                selected_location_id: 999,
                selected_time_slots: [],
                submitted_at: '2026-09-20T00:00:00Z',
                message: null,
              },
            }),
          ],
        }),
      )
      const wrapper = mountView()

      expect(wrapper.text()).toContain('選擇：未知地點')
      expect(wrapper.text()).toContain('未選時段')
    })

    it('尚未選地點時顯示「未選擇」', () => {
      useDetailState(
        createInvite('open', {
          guests: [
            createGuest({
              response: {
                selected_location_id: null,
                selected_time_slots: [],
                submitted_at: null,
                message: null,
              },
            }),
          ],
        }),
      )
      const wrapper = mountView()

      expect(wrapper.text()).toContain('選擇：未選擇')
    })

    it('點擊「複製連結」委派 composable copyGuestLink（提示與剪貼簿邏輯在 composable）', async () => {
      useDetailState(createInvite('open', { guests: [createGuest({ token: 'abc-token' })] }))
      const wrapper = mountView()

      const copyButton = wrapper.findAll('button').find((b) => b.text() === '複製連結')
      await copyButton?.trigger('click')

      expect(mocks.copyGuestLink).toHaveBeenCalledWith('abc-token')
    })

    it('點擊「移除」呼叫 removeGuest', async () => {
      useDetailState(createInvite('open', { guests: [createGuest({ id: 8 })] }))
      const wrapper = mountView()

      const removeButton = wrapper.findAll('button').find((b) => b.text() === '移除')
      await removeButton?.trigger('click')

      expect(mocks.removeGuest).toHaveBeenCalledWith(8)
    })

    it('點擊「新增受邀者」，輸入備註後呼叫 addGuest', async () => {
      mocks.prompt.mockResolvedValue({ value: '小美' })
      useDetailState(createInvite('open', { guests: [] }))
      const wrapper = mountView()

      const addButton = wrapper.findAll('button').find((b) => b.text() === '新增受邀者')
      await addButton?.trigger('click')
      await wrapper.vm.$nextTick()

      expect(mocks.addGuest).toHaveBeenCalledWith({ guest_label: '小美' })
    })

    it('新增受邀者輸入空白時 guest_label 傳 null', async () => {
      mocks.prompt.mockResolvedValue({ value: '' })
      useDetailState(createInvite('open', { guests: [] }))
      const wrapper = mountView()

      const addButton = wrapper.findAll('button').find((b) => b.text() === '新增受邀者')
      await addButton?.trigger('click')
      await wrapper.vm.$nextTick()

      expect(mocks.addGuest).toHaveBeenCalledWith({ guest_label: null })
    })

    it('取消新增受邀者時不呼叫 addGuest', async () => {
      mocks.prompt.mockRejectedValue('cancel')
      useDetailState(createInvite('open', { guests: [] }))
      const wrapper = mountView()

      const addButton = wrapper.findAll('button').find((b) => b.text() === '新增受邀者')
      await addButton?.trigger('click')
      await wrapper.vm.$nextTick()

      expect(mocks.addGuest).not.toHaveBeenCalled()
    })
  })

  describe('定案表單', () => {
    it('status 不是 open 時不顯示定案表單', () => {
      useDetailState(createInvite('finalized'))
      const wrapper = mountView()

      expect(wrapper.findAll('button').some((b) => b.text() === '送出定案')).toBe(false)
    })

    describe('定案日選擇限制', () => {
      beforeEach(() => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-10-01T04:00:00Z'))
      })
      afterEach(() => {
        vi.useRealTimers()
      })

      function getDisabledDate(): (date: Date) => boolean {
        useDetailState(createInvite('open'))
        const wrapper = mountView()
        return wrapper.findComponent(ElDatePickerStub).props('disabledDate') as (
          date: Date,
        ) => boolean
      }

      it('可赴約區間外的日期停用', () => {
        const disabledDate = getDisabledDate()

        expect(disabledDate(new Date('2026-10-09T00:00:00'))).toBe(true)
        expect(disabledDate(new Date('2026-10-11T00:00:00'))).toBe(false)
        expect(disabledDate(new Date('2026-10-13T00:00:00'))).toBe(true)
      })

      it('早於（台北）今天的日期停用，即使仍在可赴約區間內', () => {
        vi.setSystemTime(new Date('2026-10-11T04:00:00Z'))
        const disabledDate = getDisabledDate()

        expect(disabledDate(new Date('2026-10-10T00:00:00'))).toBe(true)
        expect(disabledDate(new Date('2026-10-11T00:00:00'))).toBe(false)
      })
    })

    it('未選齊時送出仍委派 submitFinalize（驗證與提示在 composable），帶上目前表單狀態', async () => {
      useDetailState(createInvite('open', { locations: [createInviteLocation({ id: 1 })] }))
      const wrapper = mountView()

      const submitButton = wrapper.findAll('button').find((b) => b.text() === '送出定案')
      await submitButton?.trigger('click')

      expect(mocks.submitFinalize).toHaveBeenCalledWith({
        locationId: null,
        date: null,
        period: null,
      })
    })

    it('選齊地點／日期／時段後送出定案', async () => {
      useDetailState(createInvite('open', { locations: [createInviteLocation({ id: 1 })] }))
      const wrapper = mountView()

      await wrapper.get('[data-test="radio-option"]').trigger('click')
      await wrapper.get('[data-test="finalize-date-picker"]').trigger('click')
      const periodOptions = wrapper.findAll('[data-test="radio-option"]')
      await periodOptions[periodOptions.length - 1]?.trigger('click')

      const submitButton = wrapper.findAll('button').find((b) => b.text() === '送出定案')
      await submitButton?.trigger('click')

      expect(mocks.submitFinalize).toHaveBeenCalledWith({
        locationId: 1,
        date: '2026-10-11',
        period: 'evening',
      })
    })
  })
})

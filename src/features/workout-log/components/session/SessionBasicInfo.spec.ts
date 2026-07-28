import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import SessionBasicInfo from './SessionBasicInfo.vue'

vi.mock('@/composables/useResponsiveDatePickerPlacement', () => ({
  useResponsiveDatePickerPlacement: () => ({
    pickerPlacement: { value: 'bottom-start' },
    pickerPopperOptions: {},
  }),
}))

const PickerStub = defineComponent({
  name: 'PickerStub',
  inheritAttrs: false,
  props: { modelValue: String },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        onClick: () => {
          const label = String(attrs['aria-label'])
          const value =
            label === '訓練日期' ? '2026-07-20' : label === '訓練開始時間' ? '22:30' : '00:15'
          emit('update:modelValue', value)
        },
      })
  },
})

function mountBasicInfo(mode: 'live' | 'manual' | 'edit' = 'manual'): ReturnType<typeof mount> {
  return mount(SessionBasicInfo, {
    props: {
      date: '2026-07-25',
      defaultRest: 90,
      endTime: '11:00',
      mode,
      note: '狀態佳',
      restAlertMode: 'both',
      startTime: '10:00',
      title: '日常訓練',
    },
    global: {
      stubs: {
        ElDatePicker: PickerStub,
        ElIcon: true,
        ElTimePicker: PickerStub,
        'i-ep-bell': true,
        'i-ep-calendar': true,
        'i-ep-clock': true,
        'i-ep-edit-pen': true,
        'i-ep-setting': true,
      },
    },
  })
}

describe('SessionBasicInfo', () => {
  it('標題與筆記 label 可關聯欄位，preset 更新標題', async () => {
    const wrapper = mountBasicInfo()
    expect(wrapper.get('label[for="workout-session-title"]').text()).toBe('標題')
    expect(wrapper.get('label[for="workout-session-note"]').text()).toBe('筆記')

    const preset = wrapper.findAll('button').find((button) => button.text() === '腿部訓練')
    await preset?.trigger('click')
    expect(wrapper.emitted('update:title')?.[0]).toEqual(['腿部訓練'])
  })

  it('組休秒數維持 30 秒下限並可增加，提醒模式可切換', async () => {
    const wrapper = mountBasicInfo()
    await wrapper.get('button[aria-label="減少預設組休 10 秒"]').trigger('click')
    await wrapper.get('button[aria-label="增加預設組休 10 秒"]').trigger('click')
    const off = wrapper.findAll('button').find((button) => button.text() === '關閉')
    await off?.trigger('click')

    expect(wrapper.emitted('update:defaultRest')).toEqual([[80], [90]])
    expect(wrapper.emitted('update:restAlertMode')?.[0]).toEqual(['off'])
  })

  it('manual/edit 日期與時間 picker 有名稱並更新對應 model', async () => {
    const wrapper = mountBasicInfo()
    await wrapper.get('[aria-label="訓練日期"]').trigger('click')
    await wrapper.get('[aria-label="訓練開始時間"]').trigger('click')
    await wrapper.get('[aria-label="訓練結束時間"]').trigger('click')

    expect(wrapper.emitted('update:date')?.[0]).toEqual(['2026-07-20'])
    expect(wrapper.emitted('update:startTime')?.[0]).toEqual(['22:30'])
    expect(wrapper.emitted('update:endTime')?.[0]).toEqual(['00:15'])
    expect(wrapper.findAll('[aria-hidden="true"]')).toHaveLength(3)
  })

  it('live 模式可切換補登，且不顯示手動日期欄位', async () => {
    const wrapper = mountBasicInfo('live')
    const toggle = wrapper.findAll('button').find((button) => button.text().includes('補登/調整'))
    await toggle?.trigger('click')

    expect(wrapper.emitted('toggleMode')).toHaveLength(1)
    expect(wrapper.find('[aria-label="訓練日期"]').exists()).toBe(false)
  })
})

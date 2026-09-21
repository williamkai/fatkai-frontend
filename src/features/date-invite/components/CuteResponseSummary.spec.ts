import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ElButtonStub } from '../test/componentStubs'
import type { GuestInviteLocation, Location, TimeSlot } from '../types'
import CuteResponseSummary from './CuteResponseSummary.vue'

const stubs = { ElButton: ElButtonStub }

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

function createOption(overrides: Partial<GuestInviteLocation> = {}): GuestInviteLocation {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    ...overrides,
  }
}

describe('CuteResponseSummary', () => {
  it('location 為 null 且無時段時不顯示地點與時段清單', () => {
    const wrapper = mount(CuteResponseSummary, {
      props: { location: null, timeSlots: [], message: null, isSubmitting: false },
      global: { stubs },
    })

    expect(wrapper.text()).not.toContain('公園')
  })

  it('顯示選定的地點與時段', () => {
    const timeSlots: TimeSlot[] = [
      { date: '2026-10-10', period: 'evening' },
      { date: '2026-10-11', period: 'morning' },
    ]
    const wrapper = mount(CuteResponseSummary, {
      props: { location: createOption(), timeSlots, message: null, isSubmitting: false },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('公園')
    expect(wrapper.text()).toContain('2026-10-10 · 晚上')
    expect(wrapper.text()).toContain('2026-10-11 · 上午')
  })

  it('有留言時顯示留言，沒有則不顯示', () => {
    const withMessage = mount(CuteResponseSummary, {
      props: { location: null, timeSlots: [], message: '想去海邊', isSubmitting: false },
      global: { stubs },
    })
    expect(withMessage.text()).toContain('想去海邊')

    const withoutMessage = mount(CuteResponseSummary, {
      props: { location: null, timeSlots: [], message: null, isSubmitting: false },
      global: { stubs },
    })
    expect(withoutMessage.text()).not.toContain('想去海邊')
  })

  it('點擊按鈕觸發對應事件', async () => {
    const wrapper = mount(CuteResponseSummary, {
      props: { location: null, timeSlots: [], message: null, isSubmitting: false },
      global: { stubs },
    })

    const buttons = wrapper.findAll('button')
    await buttons[0]?.trigger('click')
    await buttons[1]?.trigger('click')
    await buttons[2]?.trigger('click')

    expect(wrapper.emitted('decline')).toHaveLength(1)
    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('restart')).toHaveLength(1)
  })

  it('isSubmitting 為 true 時所有按鈕停用', () => {
    const wrapper = mount(CuteResponseSummary, {
      props: { location: null, timeSlots: [], message: null, isSubmitting: true },
      global: { stubs },
    })

    wrapper.findAll('button').forEach((button) => {
      expect(button.attributes('disabled')).toBeDefined()
    })
  })
})

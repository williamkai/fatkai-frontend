import { mount } from '@vue/test-utils'
import { defineComponent, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  NOTE_FONT_SIZE_REM_MAX,
  NOTE_FONT_SIZE_REM_MIN,
  NOTE_FONT_SIZE_REM_STEP,
} from '../constants/noteReaderFont'
import NoteFontSizeControl from './NoteFontSizeControl.vue'

const mocks = vi.hoisted(() => ({
  setFontSizeRem: vi.fn(),
  useNoteReaderStore: vi.fn(),
}))

vi.mock('@/features/note/stores/noteReader', () => ({
  useNoteReaderStore: mocks.useNoteReaderStore,
}))

const SliderStub = defineComponent({
  inheritAttrs: false,
  props: {
    modelValue: { type: Number, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    step: { type: Number, required: true },
    formatTooltip: { type: Function, required: true },
  },
  emits: ['update:modelValue'],
  template:
    '<button v-bind="$attrs" type="button" @click="$emit(\'update:modelValue\', 1.3)">slider</button>',
})

describe('NoteFontSizeControl', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useNoteReaderStore.mockReturnValue(
      reactive({
        fontSizeRem: 1.15,
        setFontSizeRem: mocks.setFontSizeRem,
      }),
    )
  })

  it('slider 使用字級上下界、步進、tooltip 與 accessible name', () => {
    const wrapper = mount(NoteFontSizeControl, {
      global: {
        stubs: {
          ElSlider: SliderStub,
        },
      },
    })
    const slider = wrapper.getComponent(SliderStub)

    expect(slider.props()).toMatchObject({
      modelValue: 1.15,
      min: NOTE_FONT_SIZE_REM_MIN,
      max: NOTE_FONT_SIZE_REM_MAX,
      step: NOTE_FONT_SIZE_REM_STEP,
    })
    expect(slider.attributes('aria-label')).toBe('筆記字級')
    expect(slider.props('formatTooltip')(1.15)).toBe('1.15rem (18px)')
  })

  it('v-model 更新委派 store 正規化，compact 套用緊湊 class', async () => {
    const wrapper = mount(NoteFontSizeControl, {
      props: { compact: true },
      global: {
        stubs: {
          ElSlider: SliderStub,
        },
      },
    })

    await wrapper.get('button').trigger('click')

    expect(mocks.setFontSizeRem).toHaveBeenCalledWith(1.3)
    expect(wrapper.get('.note-font-size-row').classes()).toContain('note-font-size-row--compact')
  })
})
